export function PageDecorations() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      <div className="side-decoration side-decoration-left">
        <span className="side-orb side-orb-one" />
        <span className="side-orb side-orb-two" />
        <span className="side-ring side-ring-one" />
        <span className="side-ring side-ring-two" />
      </div>
      <div className="side-decoration side-decoration-right">
        <span className="side-orb side-orb-one" />
        <span className="side-orb side-orb-two" />
        <span className="side-ring side-ring-one" />
        <span className="side-ring side-ring-two" />
      </div>
    </div>
  );
}
