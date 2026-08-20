import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { Navigate } from "react-router-dom";
import { Eye, EyeOff, Truck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { apiError } from "@/lib/tm";

export default function Login() {
  const { user, login } = useAuth();
  const [email, setEmail] = useState("nano.supriatna80@gmail.com");
  const [password, setPassword] = useState("admin123");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email, password);
      toast.success("Login berhasil");
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-100">
      <div className="hidden lg:flex flex-1 relative overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1766785368863-f2188a8c8b32?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NTYxOTJ8MHwxfHNlYXJjaHwxfHx0cnVja3MlMjBvbiUyMGhpZ2h3YXklMjBsb2dpc3RpY3N8ZW58MHx8fHwxNzg3MjI0MDYwfDA&ixlib=rb-4.1.0&q=85"
          alt="Trucks"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-slate-900/70" />
        <div className="relative z-10 p-12 flex flex-col justify-between text-white">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 bg-white rounded-lg flex items-center justify-center overflow-hidden p-1.5">
              <img src="https://customer-assets-4nw71qhi.emergentagent.net/job_tunas-logistik/artifacts/g0s6axoq_WhatsApp%20Image%202026-06-08%20at%2006.22.40.jpeg" alt="TM Logo" className="w-full h-full object-contain" />
            </div>
            <div>
              <div className="font-bold text-xl">PT TUNAS MANDIRI</div>
              <div className="text-sm text-slate-300">Sistem Ekspedisi & Keuangan</div>
            </div>
          </div>
          <div>
            <h1 className="text-4xl font-bold mb-4">Ekspedisi Andal.<br/>Keuangan Rapi.</h1>
            <p className="text-slate-300 max-w-md">Kelola ritase, invoice, piutang, arus kas dan buku besar armada Anda dalam satu platform terintegrasi.</p>
          </div>
          <div className="text-xs text-slate-400">© 2026 PT Tunas Mandiri</div>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div className="w-12 h-12 bg-white rounded-lg flex items-center justify-center overflow-hidden p-1 border border-slate-200">
              <img src="https://customer-assets-4nw71qhi.emergentagent.net/job_tunas-logistik/artifacts/g0s6axoq_WhatsApp%20Image%202026-06-08%20at%2006.22.40.jpeg" alt="TM Logo" className="w-full h-full object-contain" />
            </div>
            <div>
              <div className="font-bold text-lg text-slate-900">PT TUNAS MANDIRI</div>
              <div className="text-xs text-slate-500">Sistem Ekspedisi & Keuangan</div>
            </div>
          </div>
          <div className="mb-8">
            <h2 className="text-3xl font-bold text-slate-900 mb-2">Selamat Datang</h2>
            <p className="text-slate-500 text-sm">Masuk untuk melanjutkan ke dashboard</p>
          </div>
          <form onSubmit={submit} className="space-y-5">
            <div>
              <Label htmlFor="email" className="text-slate-700">Email / Username</Label>
              <Input
                id="email" data-testid="login-email"
                value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@tunasmandiri.co.id"
                className="mt-1.5" required
              />
            </div>
            <div>
              <Label htmlFor="pw" className="text-slate-700">Password</Label>
              <div className="relative mt-1.5">
                <Input
                  id="pw" data-testid="login-password"
                  type={show ? "text" : "password"}
                  value={password} onChange={(e) => setPassword(e.target.value)}
                  className="pr-10" required
                />
                <button type="button" onClick={() => setShow(!show)}
                  data-testid="login-toggle-password"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                  {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <Button
              type="submit" data-testid="login-submit"
              disabled={loading}
              className="w-full bg-emerald-600 hover:bg-emerald-700 h-11 text-white font-semibold"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Masuk
            </Button>
          </form>
          <div className="mt-6 p-4 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-600">
            <div className="font-semibold text-slate-700 mb-1">Akun Demo:</div>
            <div>Email: <span className="font-mono">nano.supriatna80@gmail.com</span></div>
            <div>Password: <span className="font-mono">admin123</span></div>
          </div>
        </div>
      </div>
    </div>
  );
}
