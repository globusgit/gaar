"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useSession } from "next-auth/react";

export default function Notes({ entityType, entityId }: any) {
  const { data: session } = useSession();
  const [note, setNote] = useState("");
  const [notes, setNotes] = useState<any[]>([]);

  const orgId = session?.user?.orgId;

  const addNote = async () => {
    if (!note.trim()) return;
    const newNote = {
      notes: note,
      loggedBy: session?.user?.employeeName || "User",
      createdAt: new Date().toLocaleString(),
    };

    // A create page has no record ID yet, so its draft notes stay on that page.
    if (entityId) {
      const response = await fetch("/api/note", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notes: note,
          orgId,
          entityType,
          entityId,
          username: session?.user?.username,
          loggedBy: session?.user?.employeeName,
          date: new Date(),
        }),
      });
      if (!response.ok) return;
    }

    setNotes((current) => [newNote, ...current]);
    setNote("");
  };
  const fetchNotes = async () => {
    if (!orgId || !entityType || !entityId) {
      setNotes([]);
      return;
    }
    const res = await fetch(
      `/api/note?entityType=${encodeURIComponent(entityType)}&entityId=${encodeURIComponent(entityId)}`,
    );
    if (!res.ok) return;
    const data = await res.json();
    setNotes(data.data || []);
  };

  useEffect(() => {
    fetchNotes();
  }, [orgId, entityType, entityId]);

  return (
    <div className="h-full flex flex-col space-y-4">
      <h2 className="text-lg font-semibold border-b pb-2">Notes</h2>

      <div className="space-y-2">
        <Textarea
          placeholder="Write a note..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <Button
          onClick={addNote}
          className="bg-cyan-900 hover:bg-cyan-600 w-full"
        >
          Add Note
        </Button>
      </div>

      <div className="space-y-3 overflow-y-auto">
        {notes.map((n, i) => (
          <div key={i} className="border rounded-lg shadow-sm">
            <div className="bg-gray-100 px-3 py-1 text-xs flex justify-between">
              <span>{n.loggedBy}</span>
              <span>
                {new Date(n.createdAt).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </span>
            </div>
            <div className="p-3 text-sm">{n.notes}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
