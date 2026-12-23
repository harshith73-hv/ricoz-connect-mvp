import React, { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

export interface TeamMember {
    id: string;
    name: string;
    email: string;
    department: string;
    role: "admin" | "member";
    status: "active" | "suspended";
}

export interface WorkspaceChannel {
    id: string;
    name: string;
    description: string;
    visibility: "public" | "private";
    createdAt: string;
}

export interface WebhookEndpoint {
    id: string;
    name: string;
    targetChannel: string;
    secretKey: string;
    active: boolean;
    lastTriggered: string;
}

const INITIAL_MEMBERS: TeamMember[] = [
    { id: "u1", name: "Harshith S.", email: "harshithsurugu74@gmail.com", department: "Product & Engineering", role: "admin", status: "active" },
    { id: "u2", name: "Aisha Khan", email: "aisha@ricozconnect.io", department: "DevOps", role: "admin", status: "active" },
    { id: "u3", name: "Marcus Lee", email: "marcus@ricozconnect.io", department: "Design", role: "member", status: "active" },
    { id: "u4", name: "Priya Nair", email: "priya@ricozconnect.io", department: "Backend", role: "member", status: "active" },
];

const INITIAL_CHANNELS: WorkspaceChannel[] = [
    { id: "c1", name: "general", description: "Company-wide announcements and Q4 updates", visibility: "public", createdAt: "2026-10-01" },
    { id: "c2", name: "product", description: "Roadmap planning, UI specs, and launch syncs", visibility: "public", createdAt: "2026-10-01" },
    { id: "c3", name: "dev-alerts", description: "Automated CI/CD, webhook, and production telemetry", visibility: "private", createdAt: "2026-10-02" },
];

const INITIAL_WEBHOOKS: WebhookEndpoint[] = [
    { id: "w1", name: "GitHub Actions Deployments", targetChannel: "dev-alerts", secretKey: "rc_wh_live_98a7f6c4d2e1", active: true, lastTriggered: "2 mins ago" },
    { id: "w2", name: "Payment Gateway Monitor", targetChannel: "dev-alerts", secretKey: "rc_wh_live_45b3e1a9c7d8", active: true, lastTriggered: "1 hour ago" },
    { id: "w3", name: "Figma Design Handoff", targetChannel: "product", secretKey: "rc_wh_live_12f8d4b6a3c9", active: false, lastTriggered: "3 days ago" },
];

export default function Admin() {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState<"users" | "channels" | "webhooks">("users");

    const [members, setMembers] = useState<TeamMember[]>(() => {
        if (typeof window === "undefined" || isSupabaseConfigured) return INITIAL_MEMBERS;
        try {
            const saved = localStorage.getItem("ricoz_admin_members");
            return saved ? JSON.parse(saved) : INITIAL_MEMBERS;
        } catch {
            return INITIAL_MEMBERS;
        }
    });

    const [channels, setChannels] = useState<WorkspaceChannel[]>(() => {
        if (typeof window === "undefined" || isSupabaseConfigured) return INITIAL_CHANNELS;
        try {
            const saved = localStorage.getItem("ricoz_admin_channels");
            return saved ? JSON.parse(saved) : INITIAL_CHANNELS;
        } catch {
            return INITIAL_CHANNELS;
        }
    });

    const [webhooks, setWebhooks] = useState<WebhookEndpoint[]>(() => {
        if (typeof window === "undefined" || isSupabaseConfigured) return INITIAL_WEBHOOKS;
        try {
            const saved = localStorage.getItem("ricoz_admin_webhooks");
            return saved ? JSON.parse(saved) : INITIAL_WEBHOOKS;
        } catch {
            return INITIAL_WEBHOOKS;
        }
    });

    // Fetch from Supabase on mount if configured
    useEffect(() => {
        let isMounted = true;
        async function fetchAdminData() {
            if (isSupabaseConfigured && supabase) {
                try {
                    const [membersRes, channelsRes, webhooksRes] = await Promise.all([
                        supabase.from("profiles").select("*"),
                        supabase.from("channels").select("*"),
                        supabase.from("webhooks").select("*"),
                    ]);

                    if (isMounted) {
                        if (membersRes.data && membersRes.data.length > 0) {
                            setMembers(membersRes.data.map((m: any) => ({
                                id: m.id,
                                name: m.name || m.full_name || "User",
                                email: m.email || "",
                                department: m.department || "Engineering",
                                role: m.role || "member",
                                status: m.status || "active",
                            })));
                        }
                        if (channelsRes.data && channelsRes.data.length > 0) {
                            setChannels(channelsRes.data.map((c: any) => ({
                                id: c.id,
                                name: c.name,
                                description: c.description || "",
                                visibility: c.visibility || "public",
                                createdAt: c.createdAt || c.created_at || new Date().toISOString().slice(0, 10),
                            })));
                        }
                        if (webhooksRes.data && webhooksRes.data.length > 0) {
                            setWebhooks(webhooksRes.data.map((w: any) => ({
                                id: w.id,
                                name: w.name,
                                targetChannel: w.targetChannel || w.target_channel || "dev-alerts",
                                secretKey: w.secretKey || w.secret_key || "",
                                active: w.active ?? true,
                                lastTriggered: w.lastTriggered || w.last_triggered || "Never",
                            })));
                        }
                    }
                } catch (err) {
                    console.error("Failed to fetch admin data from Supabase:", err);
                }
            }
        }
        fetchAdminData();
        return () => {
            isMounted = false;
        };
    }, []);

    const [inviteName, setInviteName] = useState("");
    const [inviteEmail, setInviteEmail] = useState("");
    const [inviteDept, setInviteDept] = useState("Engineering");

    const [channelName, setChannelName] = useState("");
    const [channelDesc, setChannelDesc] = useState("");
    const [channelVis, setChannelVis] = useState<"public" | "private">("public");

    const [webhookName, setWebhookName] = useState("");
    const [webhookChannel, setWebhookChannel] = useState("dev-alerts");
    const [copiedId, setCopiedId] = useState<string | null>(null);

    useEffect(() => {
        if (typeof window !== "undefined" && !isSupabaseConfigured) {
            try {
                localStorage.setItem("ricoz_admin_members", JSON.stringify(members));
            } catch {}
        }
    }, [members]);

    useEffect(() => {
        if (typeof window !== "undefined" && !isSupabaseConfigured) {
            try {
                localStorage.setItem("ricoz_admin_channels", JSON.stringify(channels));
            } catch {}
        }
    }, [channels]);

    useEffect(() => {
        if (typeof window !== "undefined" && !isSupabaseConfigured) {
            try {
                localStorage.setItem("ricoz_admin_webhooks", JSON.stringify(webhooks));
            } catch {}
        }
    }, [webhooks]);

    const handleAddMember = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!inviteName.trim() || !inviteEmail.trim()) return;
        const newMember: TeamMember = {
            id: crypto.randomUUID(),
            name: inviteName.trim(),
            email: inviteEmail.trim(),
            department: inviteDept,
            role: "member",
            status: "active",
        };
        setMembers((prev) => [...prev, newMember]);
        setInviteName("");
        setInviteEmail("");

        if (isSupabaseConfigured && supabase) {
            try {
                await supabase.from("profiles").insert({
                    id: newMember.id,
                    name: newMember.name,
                    email: newMember.email,
                    department: newMember.department,
                    role: newMember.role,
                    status: newMember.status,
                });
            } catch (err) {
                console.error("Failed to insert member into Supabase profiles:", err);
            }
        }
    };

    const toggleUserRole = async (id: string) => {
        let updatedRole: "admin" | "member" = "admin";
        setMembers((prev) =>
            prev.map((m) => {
                if (m.id === id) {
                    updatedRole = m.role === "admin" ? "member" : "admin";
                    return { ...m, role: updatedRole };
                }
                return m;
            })
        );
        if (isSupabaseConfigured && supabase) {
            try {
                await supabase.from("profiles").update({ role: updatedRole }).eq("id", id);
            } catch (err) {
                console.error("Failed to update user role in Supabase:", err);
            }
        }
    };

    const toggleUserStatus = async (id: string) => {
        let updatedStatus: "active" | "suspended" = "active";
        setMembers((prev) =>
            prev.map((m) => {
                if (m.id === id) {
                    updatedStatus = m.status === "active" ? "suspended" : "active";
                    return { ...m, status: updatedStatus };
                }
                return m;
            })
        );
        if (isSupabaseConfigured && supabase) {
            try {
                await supabase.from("profiles").update({ status: updatedStatus }).eq("id", id);
            } catch (err) {
                console.error("Failed to update user status in Supabase:", err);
            }
        }
    };

    const handleCreateChannel = async (e: React.FormEvent) => {
        e.preventDefault();
        const formatted = channelName
            .trim()
            .toLowerCase()
            .replace(/\s+/g, "-")
            .replace(/[^a-z0-9-]/g, "");
        if (!formatted) return;
        const newChan: WorkspaceChannel = {
            id: crypto.randomUUID(),
            name: formatted,
            description: channelDesc.trim() || "Team workspace channel",
            visibility: channelVis,
            createdAt: new Date().toISOString().slice(0, 10),
        };
        setChannels((prev) => [...prev, newChan]);
        setChannelName("");
        setChannelDesc("");

        if (isSupabaseConfigured && supabase) {
            try {
                await supabase.from("channels").insert(newChan);
            } catch (err) {
                console.error("Failed to insert channel into Supabase:", err);
            }
        }
    };

    const deleteChannel = async (id: string) => {
        setChannels((prev) => prev.filter((c) => c.id !== id));
        if (isSupabaseConfigured && supabase) {
            try {
                await supabase.from("channels").delete().eq("id", id);
            } catch (err) {
                console.error("Failed to delete channel from Supabase:", err);
            }
        }
    };

    const generateKey = () =>
        `rc_wh_live_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;

    const handleCreateWebhook = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!webhookName.trim()) return;
        const newWebhook: WebhookEndpoint = {
            id: crypto.randomUUID(),
            name: webhookName.trim(),
            targetChannel: webhookChannel,
            secretKey: generateKey(),
            active: true,
            lastTriggered: "Never",
        };
        setWebhooks((prev) => [newWebhook, ...prev]);
        setWebhookName("");

        if (isSupabaseConfigured && supabase) {
            try {
                await supabase.from("webhooks").insert({
                    id: newWebhook.id,
                    name: newWebhook.name,
                    target_channel: newWebhook.targetChannel,
                    secret_key: newWebhook.secretKey,
                    active: newWebhook.active,
                    last_triggered: newWebhook.lastTriggered,
                });
            } catch (err) {
                console.error("Failed to insert webhook into Supabase:", err);
            }
        }
    };

    const rotateWebhookKey = async (id: string) => {
        const newKey = generateKey();
        setWebhooks((prev) =>
            prev.map((w) => (w.id === id ? { ...w, secretKey: newKey } : w))
        );
        if (isSupabaseConfigured && supabase) {
            try {
                await supabase.from("webhooks").update({ secret_key: newKey }).eq("id", id);
            } catch (err) {
                console.error("Failed to rotate webhook key in Supabase:", err);
            }
        }
    };

    const toggleWebhookActive = async (id: string) => {
        let updatedActive = true;
        setWebhooks((prev) =>
            prev.map((w) => {
                if (w.id === id) {
                    updatedActive = !w.active;
                    return { ...w, active: updatedActive };
                }
                return w;
            })
        );
        if (isSupabaseConfigured && supabase) {
            try {
                await supabase.from("webhooks").update({ active: updatedActive }).eq("id", id);
            } catch (err) {
                console.error("Failed to toggle webhook state in Supabase:", err);
            }
        }
    };

    const copySecret = (id: string, key: string) => {
        if (typeof navigator !== "undefined" && navigator.clipboard) {
            navigator.clipboard.writeText(key);
        }
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 1800);
    };

    const handleTabKeyDown = (e: React.KeyboardEvent, currentTabId: "users" | "channels" | "webhooks") => {
        const tabs: ("users" | "channels" | "webhooks")[] = ["users", "channels", "webhooks"];
        const currentIndex = tabs.indexOf(currentTabId);
        if (e.key === "ArrowRight") {
            e.preventDefault();
            const nextTab = tabs[(currentIndex + 1) % tabs.length]!;
            setActiveTab(nextTab);
            const el = document.getElementById(`tab-${nextTab}`);
            el?.focus();
        } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            const prevTab = tabs[(currentIndex - 1 + tabs.length) % tabs.length]!;
            setActiveTab(prevTab);
            const el = document.getElementById(`tab-${prevTab}`);
            el?.focus();
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 p-6 text-slate-900">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => navigate({ to: "/" })}
                            aria-label="Back to Feed"
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2"
                        >
                            ← Back to Feed
                        </button>
                        <h1 className="text-xl font-semibold">Workspace Admin Console</h1>
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                            Admin Access {isSupabaseConfigured ? "(Supabase)" : "(Local)"}
                        </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                        Manage team member permissions, workspace channels, and inbound webhook keys.
                    </p>
                </div>

                <div className="flex gap-3 text-xs">
                    <div className="rounded-lg border border-slate-200 bg-white px-4 py-2">
                        <span className="text-slate-500">Active Members: </span>
                        <span className="font-semibold">
                            {members.filter((m) => m.status === "active").length}
                        </span>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white px-4 py-2">
                        <span className="text-slate-500">Channels: </span>
                        <span className="font-semibold">{channels.length}</span>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white px-4 py-2">
                        <span className="text-slate-500">Live Webhooks: </span>
                        <span className="font-semibold">
                            {webhooks.filter((w) => w.active).length}
                        </span>
                    </div>
                </div>
            </div>

            <div role="tablist" aria-label="Admin Navigation Tabs" className="mb-6 flex gap-2 border-b border-slate-200 pb-2">
                {[
                    { id: "users", label: "Users & Roles" },
                    { id: "channels", label: "Channels" },
                    { id: "webhooks", label: "Webhook Keys" },
                ].map((tab) => {
                    const isSelected = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            id={`tab-${tab.id}`}
                            role="tab"
                            aria-selected={isSelected}
                            aria-controls={`panel-${tab.id}`}
                            tabIndex={isSelected ? 0 : -1}
                            onClick={() =>
                                setActiveTab(tab.id as "users" | "channels" | "webhooks")
                            }
                            onKeyDown={(e) => handleTabKeyDown(e, tab.id as "users" | "channels" | "webhooks")}
                            className={`rounded-lg px-4 py-2 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 ${
                                isSelected
                                    ? "bg-slate-900 text-white"
                                    : "text-slate-600 hover:bg-slate-200/70"
                            }`}
                        >
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            {activeTab === "users" && (
                <div id="panel-users" role="tabpanel" aria-labelledby="tab-users" className="space-y-6">
                    <form
                        onSubmit={handleAddMember}
                        className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-4"
                    >
                        <input
                            type="text"
                            required
                            aria-label="Full Name"
                            placeholder="Full Name (e.g., Rohan Verma)"
                            value={inviteName}
                            onChange={(e) => setInviteName(e.target.value)}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                        />
                        <input
                            type="email"
                            required
                            aria-label="Work Email"
                            placeholder="Work Email"
                            value={inviteEmail}
                            onChange={(e) => setInviteEmail(e.target.value)}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                        />
                        <input
                            type="text"
                            aria-label="Department"
                            placeholder="Department"
                            value={inviteDept}
                            onChange={(e) => setInviteDept(e.target.value)}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                        />
                        <button
                            type="submit"
                            aria-label="Add Member"
                            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2"
                        >
                            + Add Member
                        </button>
                    </form>

                    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                                <tr>
                                    <th className="px-4 py-3">Member</th>
                                    <th className="px-4 py-3">Department</th>
                                    <th className="px-4 py-3">Role</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {members.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                                            No team members found. Add one above to get started.
                                        </td>
                                    </tr>
                                ) : (
                                    members.map((m) => (
                                        <tr key={m.id}>
                                            <td className="px-4 py-3">
                                                <p className="font-medium text-slate-900">{m.name}</p>
                                                <p className="text-xs text-slate-500">{m.email}</p>
                                            </td>
                                            <td className="px-4 py-3 text-slate-600">{m.department}</td>
                                            <td className="px-4 py-3">
                                                <span
                                                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                                                        m.role === "admin"
                                                            ? "bg-purple-100 text-purple-700"
                                                            : "bg-slate-100 text-slate-700"
                                                    }`}
                                                >
                                                    {m.role}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span
                                                    className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${
                                                        m.status === "active"
                                                            ? "bg-emerald-50 text-emerald-700"
                                                            : "bg-red-50 text-red-600"
                                                    }`}
                                                >
                                                    {m.status}
                                                </span>
                                            </td>
                                            <td className="space-x-2 px-4 py-3 text-right">
                                                <button
                                                    onClick={() => toggleUserRole(m.id)}
                                                    aria-label={`Make ${m.name} ${m.role === "admin" ? "Member" : "Admin"}`}
                                                    className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900"
                                                >
                                                    Make {m.role === "admin" ? "Member" : "Admin"}
                                                </button>
                                                <button
                                                    onClick={() => toggleUserStatus(m.id)}
                                                    aria-label={`${m.status === "active" ? "Suspend" : "Activate"} ${m.name}`}
                                                    className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-600"
                                                >
                                                    {m.status === "active" ? "Suspend" : "Activate"}
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {activeTab === "channels" && (
                <div id="panel-channels" role="tabpanel" aria-labelledby="tab-channels" className="space-y-6">
                    <form
                        onSubmit={handleCreateChannel}
                        className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-4"
                    >
                        <input
                            type="text"
                            required
                            aria-label="Channel name"
                            placeholder="Channel name (e.g., qa-alerts)"
                            value={channelName}
                            onChange={(e) => setChannelName(e.target.value)}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                        />
                        <input
                            type="text"
                            aria-label="Channel purpose or description"
                            placeholder="Channel purpose / description"
                            value={channelDesc}
                            onChange={(e) => setChannelDesc(e.target.value)}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                        />
                        <select
                            aria-label="Channel visibility"
                            value={channelVis}
                            onChange={(e) =>
                                setChannelVis(e.target.value as "public" | "private")
                            }
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                        >
                            <option value="public">Public Channel</option>
                            <option value="private">Private (Invite Only)</option>
                        </select>
                        <button
                            type="submit"
                            aria-label="Create Channel"
                            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2"
                        >
                            + Create Channel
                        </button>
                    </form>

                    {channels.length === 0 ? (
                        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500 shadow-sm">
                            No workspace channels found. Create one above to get started.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                            {channels.map((ch) => (
                                <div
                                    key={ch.id}
                                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                                >
                                    <div>
                                        <div className="flex items-center justify-between">
                                            <h3 className="font-semibold text-slate-900">#{ch.name}</h3>
                                            <span
                                                className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                                                    ch.visibility === "private"
                                                        ? "bg-amber-100 text-amber-800"
                                                        : "bg-slate-100 text-slate-600"
                                                }`}
                                            >
                                                {ch.visibility}
                                            </span>
                                        </div>
                                        <p className="mt-2 text-xs text-slate-500">
                                            {ch.description}
                                        </p>
                                    </div>

                                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-400">
                                        <span>Created {ch.createdAt}</span>
                                        {!["general", "product", "dev-alerts"].includes(ch.name) && (
                                            <button
                                                onClick={() => deleteChannel(ch.id)}
                                                aria-label={`Delete channel #${ch.name}`}
                                                className="font-medium text-red-600 hover:underline focus:outline-none focus:ring-2 focus:ring-red-600"
                                            >
                                                Delete
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {activeTab === "webhooks" && (
                <div id="panel-webhooks" role="tabpanel" aria-labelledby="tab-webhooks" className="space-y-6">
                    <form
                        onSubmit={handleCreateWebhook}
                        className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-3"
                    >
                        <input
                            type="text"
                            required
                            aria-label="Integration name"
                            placeholder="Integration name (e.g., Sentry Alerts)"
                            value={webhookName}
                            onChange={(e) => setWebhookName(e.target.value)}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                        />
                        <select
                            aria-label="Target Channel"
                            value={webhookChannel}
                            onChange={(e) => setWebhookChannel(e.target.value)}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                        >
                            {channels.map((ch) => (
                                <option key={ch.id} value={ch.name}>
                                    Target: #{ch.name}
                                </option>
                            ))}
                        </select>
                        <button
                            type="submit"
                            aria-label="Generate Webhook Token"
                            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2"
                        >
                            + Generate Webhook Token
                        </button>
                    </form>

                    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                                <tr>
                                    <th className="px-4 py-3">Integration</th>
                                    <th className="px-4 py-3">Target Channel</th>
                                    <th className="px-4 py-3">Signing Secret</th>
                                    <th className="px-4 py-3">State</th>
                                    <th className="px-4 py-3 text-right">Controls</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {webhooks.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                                            No webhook integrations found. Generate one above to get started.
                                        </td>
                                    </tr>
                                ) : (
                                    webhooks.map((wh) => (
                                        <tr key={wh.id}>
                                            <td className="px-4 py-3">
                                                <p className="font-medium text-slate-900">{wh.name}</p>
                                                <p className="text-xs text-slate-400">
                                                    Last event: {wh.lastTriggered}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3 font-mono text-xs text-slate-700">
                                                #{wh.targetChannel}
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-2">
                                                    <code className="rounded bg-slate-100 px-2 py-1 text-xs text-slate-800">
                                                        {wh.secretKey}
                                                    </code>
                                                    <button
                                                        onClick={() => copySecret(wh.id, wh.secretKey)}
                                                        aria-label={`Copy secret key for ${wh.name}`}
                                                        className="text-xs font-medium text-emerald-600 hover:underline focus:outline-none focus:ring-2 focus:ring-emerald-600"
                                                    >
                                                        {copiedId === wh.id ? "Copied" : "Copy"}
                                                    </button>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span
                                                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                                                        wh.active
                                                            ? "bg-emerald-50 text-emerald-700"
                                                            : "bg-slate-100 text-slate-500"
                                                    }`}
                                                >
                                                    {wh.active ? "Active" : "Paused"}
                                                </span>
                                            </td>
                                            <td className="space-x-2 px-4 py-3 text-right">
                                                <button
                                                    onClick={() => rotateWebhookKey(wh.id)}
                                                    aria-label={`Rotate key for ${wh.name}`}
                                                    className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900"
                                                >
                                                    Rotate Key
                                                </button>
                                                <button
                                                    onClick={() => toggleWebhookActive(wh.id)}
                                                    aria-label={`${wh.active ? "Pause" : "Enable"} webhook ${wh.name}`}
                                                    className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900"
                                                >
                                                    {wh.active ? "Pause" : "Enable"}
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}
