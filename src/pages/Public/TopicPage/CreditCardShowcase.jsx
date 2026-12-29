import React, { useState, useEffect } from "react";
import {
  collection,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import { db } from "../../../lib/firebase";
import "./CreditCardShowcase.css";

const NETWORK_COLORS = {
  visa:       "#1a1f71",
  mastercard: "#EB001B",
  amex:       "#007bc1",
  rupay:      "#0d5ea5",
  other:      "#636e72",
};

const NETWORK_LOGOS = {
  visa:       "VISA",
  mastercard: "⬤ ⬤",
  amex:       "AMEX",
  rupay:      "RuPay",
  diners:     "Diners",
  other:      "CARD",
};

const NETWORK_NAMES = {
  visa:       "Visa",
  mastercard: "Mastercard",
  amex:       "American Express",
  rupay:      "RuPay",
  diners:     "Diners Club",
};

const STATUS_COLORS = {
  active:    "#00b894",
  applied:   "#fdcb6e",
  approved:  "#a29bfe",
  closed:    "#a5adb0",
};

/** A picture already shows the bank, chip and network, so nothing is printed over it. */
function CardFront({ card, cardName, network }) {
  const [pictureFailed, setPictureFailed] = useState(false);
  const picture = card.cardImageUrl || card.imageUrl || "";
  const networkColor = NETWORK_COLORS[network] || NETWORK_COLORS.other;

  return (
    <div
      className="ccs-card ccs-card-front"
      style={{ background: `linear-gradient(135deg, ${networkColor}cc, ${networkColor}55)` }}
    >
      {picture && !pictureFailed ? (
        <img
          className="ccs-card-picture"
          src={picture}
          alt=""
          loading="lazy"
          onError={() => setPictureFailed(true)}
        />
      ) : (
        <>
          <div className="ccs-card-overlay" />
          <div className="ccs-card-content">
            <div className="ccs-card-top">
              <span className="ccs-card-issuer">{card.issuer || ""}</span>
              <span className="ccs-card-network">
                {NETWORK_LOGOS[network] || NETWORK_LOGOS.other}
              </span>
            </div>
            <div className="ccs-card-chip">▬</div>
            <div className="ccs-card-number">•••• •••• •••• ••••</div>
            <span className="ccs-card-name">{cardName}</span>
          </div>
        </>
      )}
    </div>
  );
}

/** Name, bank, network and status are under the card, so the back leaves them out. */
function CardBack({ card }) {
  const joined = card.joiningDate || card.joinedDate;
  const facts = [
    ["Type", card.cardType],
    [
      "Annual fee",
      card.annualFee !== undefined &&
        card.annualFee !== "" &&
        `₹${Number(card.annualFee || 0).toLocaleString("en-IN")}`,
    ],
    [
      "Since",
      joined &&
        new Date(joined).toLocaleDateString("en-IN", { month: "short", year: "numeric" }),
    ],
  ].filter(([, value]) => value);
  const benefits =
    typeof card.benefits === "string" ? card.benefits.split("\n") : card.benefits || [];

  return (
    <div className="ccs-card ccs-card-back">
      <div className="ccs-card-back-stripe" />
      <div className="ccs-card-back-content">
        <dl className="ccs-facts">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="ccs-detail-label">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {benefits.some(Boolean) && (
          <div className="ccs-benefits">
            <span className="ccs-detail-label">Key benefits</span>
            <ul className="ccs-benefits-list">
              {benefits.filter(Boolean).slice(0, 4).map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          </div>
        )}
        {card.notes && <p className="ccs-detail-notes">{card.notes}</p>}
      </div>
    </div>
  );
}

export default function CreditCardShowcase() {
  const [cards, setCards]     = useState([]);
  const [flipped, setFlipped] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const snap = await getDocs(
          query(
            collection(db, "creditCards"),
            where("isPublic", "==", true)
          )
        );
        const cardList = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        cardList.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
        setCards(cardList);
      } catch (err) {
        console.error("CreditCardShowcase load error:", err);
      }
      setLoading(false);
    };
    load();
  }, []);

  if (loading) {
    return (
      <div className="ccs-loading">
        <div className="ccs-spinner" />
        <p>Loading cards…</p>
      </div>
    );
  }

  if (cards.length === 0) {
    return (
      <div className="ccs-empty">
        <span>💳</span>
        <h2>No cards published yet</h2>
        <p>The admin hasn't published any cards to this showcase.</p>
      </div>
    );
  }

  return (
    <div className="ccs-wrapper">
      <div className="ccs-count-badge">
        💳 {cards.length} card{cards.length !== 1 ? "s" : ""} in wallet
      </div>

      <div className="ccs-grid">
        {cards.map((card, idx) => {
          const network = (card.network || "other").toLowerCase();
          const isFlipped = flipped === card.id;
          const cardName = card.cardName || card.name || "Card";
          const status = card.status || "active";
          const statusColor = STATUS_COLORS[status] || STATUS_COLORS.closed;

          return (
            <div
              key={card.id}
              className={`ccs-card-scene ${isFlipped ? "flipped" : ""}`}
              style={{ "--anim-delay": `${idx * 0.08}s` }}
              onClick={() => setFlipped(isFlipped ? null : card.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === "Enter" && setFlipped(isFlipped ? null : card.id)}
              aria-label={`${cardName} — tap to see details`}
            >
              <div className="ccs-card-flipper">
                <CardFront card={card} cardName={cardName} network={network} />
                <CardBack card={card} />
              </div>

              <div className="ccs-caption">
                <span className="ccs-caption-name">{cardName}</span>
                <span
                  className="ccs-card-status"
                  style={{
                    background: `${statusColor}33`,
                    color: statusColor,
                    borderColor: `${statusColor}55`,
                  }}
                >
                  {status}
                </span>
                <span className="ccs-caption-meta">
                  {[card.issuer, NETWORK_NAMES[network]].filter(Boolean).join(" · ")}
                </span>
                <span className="ccs-caption-hint">
                  {isFlipped ? "Tap to turn back" : "Tap for details"}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
