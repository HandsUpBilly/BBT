// A non-interactive frame for the board. It stays put when the pitch scrolls.
export function Terraces() {
  return (
    <div className="stadium-seats" aria-hidden="true">
      <div className="stadium-lamps" />
      <div className="stadium-lamps stadium-lamps--far" />
    </div>
  );
}
