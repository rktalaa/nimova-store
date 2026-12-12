import { memberForToken } from "@/lib/admin-team";
import { SetupForm } from "./setup-form";

export const metadata = { title: "Set your password" };
export const dynamic = "force-dynamic";

export default async function Setup({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const token = String((await searchParams).token ?? "");
  const u = await memberForToken(token);
  return (
    <div className="wrap" style={{ maxWidth: 440 }}>
      <h1>Set your password</h1>
      {u ? <>
        <p className="date">Hi {u.name}. Choose a password for {u.email}. Use at least 12 characters.</p>
        <SetupForm token={token} />
      </> : <p className="off">This link has expired or was already used. Ask the owner for a new one.</p>}
    </div>
  );
}
