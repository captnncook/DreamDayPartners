// Align columns from the units side so existing digits keep moving when a value grows.
export default function RollingValue({ text }: { text: string }) {
  return <span className="ddp-rolling-value">
    <span className="sr-only">{text}</span>
    <span aria-hidden="true" className="ddp-digit-columns">
      {Array.from(text).map((character, index) => {
        if (!/\d/.test(character)) return <span key={text.length - index}>{character}</span>;
        return <span className="ddp-digit-window" key={text.length - index}>
          <span className="ddp-digit-strip" style={{ transform: `translateY(-${Number(character) * 10}%)` }}>
            {Array.from("0123456789", digit => <span key={digit}>{digit}</span>)}
          </span>
        </span>;
      })}
    </span>
  </span>;
}
