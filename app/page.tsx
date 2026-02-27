"use client";

import React, { useEffect, useRef, useState } from "react";

const STORAGE_KEY = "work-tracker";
const MINIMUM_WORK_MS = 8 * 60 * 60 * 1000;

type LogEntry = {
  inTime: string;
  outTime?: string;
  durationMs?: number;
};

type StoredData = {
  date: string;
  isRunning: boolean;
  isOut: boolean;
  logs: LogEntry[];
  totalWorkedMs: number;
  totalBreakMs: number;
  lastWorkStartTime: string | null;
  lastBreakStartTime: string | null;
};

export default function Home() {
  const [data, setData] = useState<StoredData | null>(null);
  const [, forceUpdate] = useState(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const todayString = new Date().toISOString().split("T")[0];

  // Load
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed: StoredData = JSON.parse(stored);
      if (parsed.date === todayString) {
        setData(parsed);
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
  }, []);

  // Save
  useEffect(() => {
    if (data) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
  }, [data]);

  // Live render tick
  useEffect(() => {
    intervalRef.current = setInterval(() => {
      forceUpdate((p) => p + 1);
    }, 1000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const now = Date.now();

  const liveWorkMs =
    data?.isRunning && !data?.isOut && data?.lastWorkStartTime
      ? now - new Date(data.lastWorkStartTime).getTime()
      : 0;

  const liveBreakMs =
    data?.isRunning && data?.isOut && data?.lastBreakStartTime
      ? now - new Date(data.lastBreakStartTime).getTime()
      : 0;

  const totalWorkDisplay = (data?.totalWorkedMs || 0) + liveWorkMs;
  const totalBreakDisplay = (data?.totalBreakMs || 0) + liveBreakMs;

  const remainingMs = Math.max(
    MINIMUM_WORK_MS - totalWorkDisplay,
    0
  );

  const formatTime = (ms: number) => {
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    return `${h.toString().padStart(2, "0")}:${m
      .toString()
      .padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const handleStart = () => {
    setData({
      date: todayString,
      isRunning: true,
      isOut: false,
      logs: [{ inTime: new Date().toISOString() }],
      totalWorkedMs: 0,
      totalBreakMs: 0,
      lastWorkStartTime: new Date().toISOString(),
      lastBreakStartTime: null,
    });
  };

  const handleOut = () => {
    if (!data?.lastWorkStartTime) return;

    const workedNow =
      now - new Date(data.lastWorkStartTime).getTime();

    const updatedLogs = data.logs.map((log, i) =>
      i === data.logs.length - 1
        ? {
          ...log,
          outTime: new Date().toISOString(),
          durationMs: workedNow,
        }
        : log
    );

    setData({
      ...data,
      isOut: true,
      logs: updatedLogs,
      totalWorkedMs: data.totalWorkedMs + workedNow,
      lastWorkStartTime: null,
      lastBreakStartTime: new Date().toISOString(),
    });
  };

  const handleIn = () => {
    if (!data?.lastBreakStartTime) return;

    const breakNow =
      now - new Date(data.lastBreakStartTime).getTime();

    setData({
      ...data,
      isOut: false,
      logs: [...data.logs, { inTime: new Date().toISOString() }],
      totalBreakMs: data.totalBreakMs + breakNow,
      lastWorkStartTime: new Date().toISOString(),
      lastBreakStartTime: null,
    });
  };

  const handleEnd = () => {
    if (!data) return;

    const confirmEnd = window.confirm(
      "Are you sure you want to end today's session?"
    );

    if (!confirmEnd) return;

    const now = Date.now();
    let updated = { ...data };

    if (!data.isOut && data.lastWorkStartTime) {
      const workedNow =
        now - new Date(data.lastWorkStartTime).getTime();

      updated.totalWorkedMs += workedNow;

      updated.logs = updated.logs.map((log, index) =>
        index === updated.logs.length - 1
          ? {
            ...log,
            outTime: new Date().toISOString(),
            durationMs: workedNow,
          }
          : log
      );
    }

    if (data.isOut && data.lastBreakStartTime) {
      const breakNow =
        now - new Date(data.lastBreakStartTime).getTime();

      updated.totalBreakMs += breakNow;
    }

    updated.isRunning = false;
    updated.lastWorkStartTime = null;
    updated.lastBreakStartTime = null;

    setData(updated);
  };

  const handleReset = () => {
    const confirmReset = window.confirm(
      "Are you sure you want to reset today's data?"
    );

    if (!confirmReset) return;

    localStorage.removeItem(STORAGE_KEY);
    setData(null);
  };
  return (
    <div className="min-h-screen bg-black text-white flex justify-center">
      <div className="w-full max-w-md p-5 space-y-6">

        {/* Header */}
        <h1 className="text-2xl font-bold text-center text-indigo-400">
          Work Tracker
        </h1>

        {/* Start Screen */}
        {!data && (
          <div className="flex justify-center mt-20">
            <button
              onClick={handleStart}
              className="bg-indigo-600 px-8 py-4 rounded-xl text-lg font-semibold shadow-lg"
            >
              Start Work
            </button>
          </div>
        )}

        {/* Main Dashboard */}
        {data && (
          <>
            {/* Timers */}
            <div className="space-y-4">

              <div className="bg-zinc-900 p-5 rounded-2xl">
                <p className="text-sm text-gray-400">Work Time</p>
                <p className="text-3xl font-mono text-green-400">
                  {formatTime(totalWorkDisplay)}
                </p>
              </div>

              <div className="bg-zinc-900 p-5 rounded-2xl">
                <p className="text-sm text-gray-400">Break Time</p>
                <p className="text-3xl font-mono text-red-400">
                  {formatTime(totalBreakDisplay)}
                </p>
              </div>

              <div className="bg-zinc-900 p-5 rounded-2xl">
                <p className="text-sm text-gray-400">
                  Remaining (Min 8h)
                </p>
                <p className="text-2xl font-mono text-yellow-400">
                  {formatTime(remainingMs)}
                </p>
              </div>
            </div>

            {/* Buttons */}
            {data.isRunning && (
              <div className="flex gap-3 mt-4">
                {!data.isOut ? (
                  <button
                    onClick={handleOut}
                    className="flex-1 bg-red-600 py-3 rounded-xl"
                  >
                    OUT
                  </button>
                ) : (
                  <button
                    onClick={handleIn}
                    className="flex-1 bg-green-600 py-3 rounded-xl"
                  >
                    IN
                  </button>
                )}

                <button
                  onClick={handleEnd}
                  className="flex-1 bg-gray-700 py-3 rounded-xl"
                >
                  END
                </button>
              </div>
            )}

            {/* Logs */}
            <div className="pt-6 space-y-3">
              <h2 className="text-lg font-semibold text-gray-300">
                Intervals
              </h2>

              <div className="space-y-2 max-h-60 overflow-y-auto">
                {data.logs.map((log, i) => (
                  <div
                    key={i}
                    className="bg-zinc-800 p-3 rounded-lg text-sm"
                  >
                    <div>
                      IN:{" "}
                      {new Date(log.inTime).toLocaleTimeString()}
                    </div>
                    <div>
                      OUT:{" "}
                      {log.outTime
                        ? new Date(log.outTime).toLocaleTimeString()
                        : "-"}
                    </div>
                    <div>
                      Duration:{" "}
                      {log.durationMs
                        ? formatTime(log.durationMs)
                        : "-"}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
        <button
          onClick={handleReset}
          className="absolute bottom-[10px] left-1/2 -translate-x-1/2
             w-14 h-14
             flex items-center justify-center
             bg-red-600 hover:bg-red-700
             rounded-full shadow-xl
             text-white text-2xl font-bold
             transition active:scale-95"
        >
          ↺
        </button>
      </div>
    </div>
  );
}