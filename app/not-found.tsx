import Link from "next/link";

export default function NotFound() {
  return <div className="wrap empty"><h1>Page not found</h1><Link className="btn" href="/">Go home</Link></div>;
}
