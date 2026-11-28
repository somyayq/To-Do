// Fixed sequences keep the decorative animation stable across form rerenders.
const streams = Array.from({ length: 40 }, (_, column) => ({
  digits: Array.from({ length: 28 }, (_, row) =>
    String((column * 7 + row * 3 + row * row) % 10),
  ).join("\n"),
  left: `${(column + 0.5) * 2.5}%`,
  duration: `${12 + (column * 7) % 13}s`,
  delay: `${-((column * 11) % 29)}s`,
}));

export default function DigitRain() {
  return (
    <div className="digit-rain" aria-hidden="true">
      {streams.map((stream, index) => (
        <div
          key={index}
          className="digit-rain-column"
          style={{
            left: stream.left,
            animationDuration: stream.duration,
            animationDelay: stream.delay,
          }}
        >
          <span className="digit-rain-stream">{stream.digits}</span>
        </div>
      ))}
    </div>
  );
}
