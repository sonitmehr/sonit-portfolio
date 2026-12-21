/// <reference types="node" />
// Reads Gmail over IMAP with an app password. Only searches and downloads:
// nothing is marked read, moved or deleted.
import { createHash } from 'node:crypto';
import { ImapFlow, type MessageStructureObject } from 'imapflow';

export interface MailCredentials {
  user: string;
  pass: string;
}

export interface FoundAttachment {
  id: string;
  address: string;
  senderName: string;
  subject: string;
  receivedAt: string;
  filename: string;
  uid: number;
  part: string;
  mailbox: string;
}

export interface SearchResult {
  messages: number;
  attachments: FoundAttachment[];
}

const STATEMENT_WORDS = /statement|e-?stmt|account summary|card summary/i;

export const looksLikeStatement = (...texts: string[]) =>
  texts.some((t) => STATEMENT_WORDS.test(t));

function connect({ user, pass }: MailCredentials) {
  return new ImapFlow({
    host: 'imap.gmail.com',
    port: 993,
    secure: true,
    auth: { user, pass },
    logger: false,
  });
}

/** Gmail's "All Mail" folder, so archived and labelled statements are found too. */
async function allMailPath(client: ImapFlow) {
  const boxes = await client.list();
  return boxes.find((b) => b.specialUse === '\\All')?.path ?? 'INBOX';
}

function pdfParts(node: MessageStructureObject, out: { part: string; filename: string }[] = []) {
  if (node.childNodes?.length) {
    for (const child of node.childNodes) pdfParts(child, out);
    return out;
  }
  const filename = node.dispositionParameters?.filename ?? node.parameters?.name ?? '';
  const isPdf = node.type === 'application/pdf' || /\.pdf$/i.test(filename);
  if (isPdf && node.part) out.push({ part: node.part, filename: filename || 'statement.pdf' });
  return out;
}

const gmailDate = (iso: string) => iso.replace(/-/g, '/');

function addDay(iso: string) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** Lists every PDF attachment in mail received from `from` to `to` (inclusive, YYYY-MM-DD). */
export async function findPdfAttachments(
  creds: MailCredentials,
  from: string,
  to: string,
): Promise<SearchResult> {
  const client = connect(creds);
  await client.connect();
  try {
    const mailbox = await allMailPath(client);
    const lock = await client.getMailboxLock(mailbox, { readOnly: true });
    try {
      const query = `has:attachment filename:pdf after:${gmailDate(from)} before:${gmailDate(addDay(to))}`;
      const uids = (await client.search({ gmraw: query }, { uid: true })) || [];
      const attachments: FoundAttachment[] = [];
      if (!uids.length) return { messages: 0, attachments };

      for await (const msg of client.fetch(
        uids,
        { uid: true, envelope: true, bodyStructure: true, internalDate: true },
        { uid: true },
      )) {
        if (!msg.bodyStructure) continue;
        const sender = msg.envelope?.from?.[0];
        const address = (sender?.address ?? 'unknown').toLowerCase();
        const subject = msg.envelope?.subject ?? '';
        const date = msg.internalDate ?? msg.envelope?.date ?? new Date();
        const receivedAt = new Date(date).toISOString();
        const messageId = msg.envelope?.messageId ?? `${mailbox}:${msg.uid}`;
        for (const { part, filename } of pdfParts(msg.bodyStructure)) {
          const id = createHash('sha1')
            .update(`${messageId}|${part}|${filename}`)
            .digest('hex')
            .slice(0, 16);
          attachments.push({
            id,
            address,
            senderName: sender?.name ?? '',
            subject,
            receivedAt,
            filename,
            uid: msg.uid,
            part,
            mailbox,
          });
        }
      }
      return { messages: uids.length, attachments };
    } finally {
      lock.release();
    }
  } finally {
    await client.logout().catch(() => client.close());
  }
}

/** Downloads the given attachments (all from one mailbox) and hands each to `save`. */
export async function downloadAttachments(
  creds: MailCredentials,
  mailbox: string,
  items: { id: string; uid: number; part: string }[],
  save: (id: string, data: Buffer) => Promise<void>,
) {
  if (!items.length) return;
  const client = connect(creds);
  await client.connect();
  try {
    const lock = await client.getMailboxLock(mailbox, { readOnly: true });
    try {
      for (const item of items) {
        const { content } = await client.download(String(item.uid), item.part, { uid: true });
        if (!content) continue;
        const chunks: Buffer[] = [];
        for await (const chunk of content) chunks.push(chunk as Buffer);
        await save(item.id, Buffer.concat(chunks));
      }
    } finally {
      lock.release();
    }
  } finally {
    await client.logout().catch(() => client.close());
  }
}
