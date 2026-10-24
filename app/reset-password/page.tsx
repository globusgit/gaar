"use client";
import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";

function ResetForm() {
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!newPassword || newPassword !== confirm) { toast.error("Passwords must match"); return; }
    setLoading(true);
    const res = await fetch("/api/auth/reset-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, newPassword }) });
    const data = await res.json();
    setLoading(false);
    if (res.ok) toast.success(data.message); else toast.error(data.message);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-4">
        <h1 className="text-xl font-bold">Reset Password</h1>
        <input type="password" placeholder="New password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} className="w-full border rounded p-2" />
        <input type="password" placeholder="Confirm password" value={confirm} onChange={e=>setConfirm(e.target.value)} className="w-full border rounded p-2" />
        <button onClick={submit} disabled={loading} className="w-full bg-cyan-700 text-white rounded p-2">{loading?"Resetting...":"Reset Password"}</button>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <ResetForm />
    </Suspense>
  );
}