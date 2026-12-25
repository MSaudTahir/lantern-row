// The one sign for "waiting on something". It takes the colour and size of the text around it.
export default function Spinner({ size = '1.1em' }) {
  return <span className="spinner" style={{ width: size, height: size }} aria-hidden="true" />;
}
