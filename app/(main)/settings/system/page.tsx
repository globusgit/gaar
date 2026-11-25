"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";

import PageHeader from "@/app/_components/PageHeader";

import { Input } from "@/components/ui/input";

import { Button } from "@/components/ui/button";

import { Label } from "@/components/ui/label";

export default function SystemSettingsPage() {
  const { data: session } = useSession();
  const isSysAdmin = session?.user?.role === "SYS_ADMIN" || session?.user?.role === "ADMIN";
  const orgId = session?.user?.orgId || "GLOBAL";

  const [settings, setSettings] = useState({
    appName: "GAAR",
    supportEmail: "",
    maxLoginAttempts: "5",
    sessionTimeout: "30",
    autoLogout: "true",
    emailEnabled: "false",
    smtpHost: "",
    smtpPort: "587",
    smtpUser: "",
    smtpPassword: "",
    smtpSecure: "false",
    emailFrom: "",
  });

  const [saving, setSaving] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [testRecipient, setTestRecipient] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await fetch(`/api/system-settings?orgId=${orgId}`);
        if (res.ok) {
          const data = await res.json();
          if (data?.data) {
            setSettings((prev) => ({ ...prev, ...data.data }));
            if (data.data.supportEmail) setTestRecipient(data.data.supportEmail);
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    if (isSysAdmin) {
      fetchSettings();
    } else {
      setLoading(false);
    }
  }, [isSysAdmin, orgId]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSettings({ ...settings, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage("");

    try {
      const res = await fetch("/api/system-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId, settings }),
      });

      const data = await res.json();

      if (res.ok) {
        setMessage("System settings saved successfully!");
      } else {
        setMessage(data.message || "Failed to save settings");
      }
    } catch {
      setMessage("Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  const handleSendTestEmail = async () => {
    setSendingTest(true);
    setMessage("");
    try {
      const res = await fetch("/api/system-settings/test-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId, recipient: testRecipient }),
      });
      const data = await res.json();
      setMessage(data.message || (res.ok ? "Test email sent successfully!" : "Failed to send test email"));
    } catch {
      setMessage("Failed to send test email");
    } finally {
      setSendingTest(false);
    }
  };

  if (!isSysAdmin) {
    return (
      <div className="space-y-4 px-0 md:px-3 lg:px-4">
        <PageHeader title="System Settings" />
        <div className="text-center py-12 text-slate-500">
          You do not have permission to access this page.
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-4 px-0 md:px-3 lg:px-4">
        <PageHeader title="System Settings" />
        <div className="text-center py-12 text-slate-500">
          Loading system settings...
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 px-0 md:px-3 lg:px-4">
      <PageHeader title="System Settings" />

      <form onSubmit={handleSubmit}>
        <div className="bg-white rounded-xl shadow-lg border p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <Label>Application Name</Label>
              <Input
                name="appName"
                value={settings.appName}
                onChange={handleChange}
              />
            </div>

            <div>
              <Label>Support Email</Label>
              <Input
                name="supportEmail"
                type="email"
                value={settings.supportEmail}
                onChange={handleChange}
              />
            </div>

            <div>
              <Label>Max Login Attempts</Label>
              <Input
                name="maxLoginAttempts"
                type="number"
                value={settings.maxLoginAttempts}
                onChange={handleChange}
              />
            </div>

            <div>
              <Label>Session Timeout (minutes)</Label>
              <Input
                name="sessionTimeout"
                type="number"
                value={settings.sessionTimeout}
                onChange={handleChange}
              />
            </div>

            <div className="md:col-span-2">
              <Label>Auto Logout on Inactivity</Label>
              <select
                name="autoLogout"
                value={settings.autoLogout}
                onChange={(e) =>
                  setSettings({ ...settings, autoLogout: e.target.value })
                }
                className="w-full border rounded-md p-2"
              >
                <option value="true">Enabled</option>
                <option value="false">Disabled</option>
              </select>
            </div>

            <div className="md:col-span-2 border-t pt-6">
              <h2 className="text-lg font-semibold text-slate-900">Fund Request Email Notifications</h2>
              <p className="mt-1 text-sm text-slate-600">
                Notify Directors when requests are submitted and requesters when their status changes.
              </p>
            </div>

            <div>
              <Label>Email Notifications</Label>
              <select
                name="emailEnabled"
                value={settings.emailEnabled}
                onChange={(e) => setSettings({ ...settings, emailEnabled: e.target.value })}
                className="w-full border rounded-md p-2"
              >
                <option value="false">Disabled</option>
                <option value="true">Enabled</option>
              </select>
            </div>

            <div>
              <Label>From Email</Label>
              <Input name="emailFrom" type="email" value={settings.emailFrom} onChange={handleChange} placeholder="notifications@example.com" />
            </div>

            <div>
              <Label>SMTP Host</Label>
              <Input name="smtpHost" value={settings.smtpHost} onChange={handleChange} placeholder="smtp.example.com" />
            </div>

            <div>
              <Label>SMTP Port</Label>
              <Input name="smtpPort" type="number" min="1" max="65535" value={settings.smtpPort} onChange={handleChange} />
            </div>

            <div>
              <Label>SMTP Username</Label>
              <Input name="smtpUser" autoComplete="off" value={settings.smtpUser} onChange={handleChange} />
            </div>

            <div>
              <Label>SMTP Password</Label>
              <Input name="smtpPassword" type="password" autoComplete="new-password" value={settings.smtpPassword} onChange={handleChange} />
              {settings.smtpPassword === "********" && (
                <p className="mt-1 text-xs text-slate-500">A password is saved. Enter a new value only to replace it.</p>
              )}
            </div>

            <div>
              <Label>Secure Connection (TLS)</Label>
              <select
                name="smtpSecure"
                value={settings.smtpSecure}
                onChange={(e) => setSettings({ ...settings, smtpSecure: e.target.value })}
                className="w-full border rounded-md p-2"
              >
                <option value="false">STARTTLS / Port 587</option>
                <option value="true">TLS / Port 465</option>
              </select>
            </div>

            <div className="md:col-span-2 rounded-lg border border-cyan-200 bg-cyan-50 p-4">
              <Label htmlFor="testRecipient">Test Recipient Email</Label>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row">
                <Input
                  id="testRecipient"
                  type="email"
                  value={testRecipient}
                  onChange={(e) => setTestRecipient(e.target.value)}
                  placeholder="recipient@example.com"
                />
                <Button
                  type="button"
                  variant="outline"
                  disabled={sendingTest || !testRecipient}
                  onClick={handleSendTestEmail}
                  className="shrink-0"
                >
                  {sendingTest ? "Sending..." : "Send Test Email"}
                </Button>
              </div>
              <p className="mt-2 text-xs text-slate-600">
                Uses the currently saved SMTP settings and does not create a fund request.
              </p>
            </div>
          </div>

          {message && (
            <div
              className={`mt-4 p-3 rounded-md text-sm ${
                message.includes("success")
                  ? "bg-green-50 text-green-700 border border-green-200"
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}
            >
              {message}
            </div>
          )}

          <div className="sticky bottom-0 z-30 flex justify-end gap-4 border-t bg-white/95 py-3 backdrop-blur">
            <Button
              type="submit"
              disabled={saving}
              className="bg-cyan-900 hover:bg-cyan-700"
            >
              {saving ? "Saving..." : "Save Settings"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}