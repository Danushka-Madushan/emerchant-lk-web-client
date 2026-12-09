import { useState, type FormEvent } from "react";
import { Store } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { merchantLogin, SERVICE_URL } from "../lib/api";

export function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await merchantLogin(email, password);
      navigate("/", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid credentials.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F4F7FB] px-4 text-[#0A2540]">
      <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs sm:p-8">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
            <Store className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold">Merchant Portal</h1>
            <p className="text-xs text-[#697386]">Sign in with your eMerchantLK account</p>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#425466]">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="merchant@store.lk"
              className="mt-1.5 h-11 w-full rounded-xl border border-[#DCE5F2] bg-[#F8FAFC] px-3 text-base"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#425466]">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-[#DCE5F2] bg-[#F8FAFC] px-3 text-base"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="h-12 w-full rounded-xl bg-[#2563EB] text-sm font-semibold text-white transition hover:bg-[#1D4ED8] disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className="mt-6 border-t border-[#E2E8F0] pt-4 text-center text-xs text-[#697386]">
          Don&apos;t have a merchant account?{" "}
          <a
            href={`${SERVICE_URL}/apply`}
            className="font-semibold text-[#1D4ED8] hover:underline"
          >
            Apply on eMerchantLK
          </a>
        </div>
      </div>
    </div>
  );
}
