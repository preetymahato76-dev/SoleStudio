import { useCallback, useRef, useState } from "react";

export default function BeforeAfterSlider({ before, after, height = 420 }) {
  const [pos, setPos] = useState(50);
  const ref = useRef(null);
  const dragging = useRef(false);

  const move = useCallback(
    (clientX) => {
      const rect = ref.current?.getBoundingClientRect();
      if (!rect) return;
      const pct = ((clientX - rect.left) / rect.width) * 100;
      setPos(Math.min(Math.max(pct, 2), 98));
    },
    []
  );

  return (
    <div
      ref={ref}
      className="relative w-full select-none overflow-hidden rounded-md bg-ink"
      style={{ height }}
      data-testid="before-after-slider"
      onPointerDown={(e) => {
        dragging.current = true;
        move(e.clientX);
      }}
      onPointerMove={(e) => dragging.current && move(e.clientX)}
      onPointerUp={() => (dragging.current = false)}
      onPointerLeave={() => (dragging.current = false)}
    >
      <img src={after} alt="After try-on" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
      <div className="absolute inset-0 overflow-hidden" style={{ width: `${pos}%` }}>
        <img
          src={before}
          alt="Your original photo"
          className="absolute inset-0 h-full w-full object-cover"
          style={{ width: ref.current?.offsetWidth ? `${ref.current.offsetWidth}px` : "100vw", maxWidth: "none" }}
          draggable={false}
        />
        <span className="absolute bottom-3 left-3 rounded-sm bg-black/70 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-white">
          Before
        </span>
      </div>
      <span className="absolute bottom-3 right-3 rounded-sm bg-electric px-2 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-white">
        After · AI
      </span>
      <div className="absolute inset-y-0 w-0.5 bg-white shadow-lg" style={{ left: `${pos}%` }}>
        <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-ink p-2">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
            <path d="M8 7l-5 5 5 5M16 7l5 5-5 5" />
          </svg>
        </div>
      </div>
    </div>
  );
}
