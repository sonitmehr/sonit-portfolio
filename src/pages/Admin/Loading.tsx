/** Stands in for a page until its data is there. */
export default function Loading({ failed }: { failed: boolean }) {
  return (
    <p className="md md-note" role={failed ? 'alert' : 'status'}>
      {failed ? 'This couldn’t be loaded. Please try again later.' : 'Loading…'}
    </p>
  );
}
