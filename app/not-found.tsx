import Link from "next/link";
export const metadata = { title: "Not on this desk" };
export default function NotFound() {
  return <main className="nf"><div className="nf-card"><span className="nf-wx">WX</span><h1>There’s nothing on this part of the desk.</h1><p>The page you asked for doesn’t exist, or it moved.</p><Link className="btn pri" href="/">Back to the desk</Link><Link className="btn" href="/work">Just the work</Link></div></main>;
}
