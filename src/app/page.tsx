"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { fetchUsers } from "@/lib/schedules";
import type { User } from "@/lib/supabase";

export default function Home() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchUsers()
      .then(setUsers)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="flex flex-1 items-center justify-center px-6 py-16">
      <main className="w-full max-w-md">
        <div className="mb-10 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">
            スケジュール管理
          </h1>
          <p className="mt-2 text-sm text-zinc-500">
            あなたの名前を選んで予定を入力できます
          </p>
        </div>

        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-sm font-medium text-zinc-500">
            あなたは誰ですか？
          </h2>

          {loading && <p className="text-sm text-zinc-400">読み込み中…</p>}
          {error && <p className="text-sm text-red-500">エラー: {error}</p>}

          <div className="grid grid-cols-2 gap-3">
            {users.map((u) => (
              <Link
                key={u.id}
                href={`/me/${u.id}`}
                className="flex items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm font-medium transition hover:border-zinc-900 hover:bg-zinc-900 hover:text-white"
              >
                {u.name}
              </Link>
            ))}
          </div>
        </section>

        <Link
          href="/calendar"
          className="mt-4 flex items-center justify-center gap-2 rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-sm font-medium shadow-sm transition hover:border-zinc-900"
        >
          <CalendarDays className="h-4 w-4" />
          月カレンダーを見る
        </Link>
      </main>
    </div>
  );
}
