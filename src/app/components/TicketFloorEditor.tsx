"use client";

import { useState } from "react";
import type { ParkingFloor } from "../types";

const PIN_LENGTH = 4;

interface TicketFloorEditorProps {
  floors: ParkingFloor[];
  currentFloorId?: string | null;
  saving: boolean;
  onSave: (floorId: string, pin: string) => void;
  onCancel: () => void;
}

// Inline editor to move a parked vehicle to another floor. Mirrors the
// Key Slot editor: pick a floor, authorize with the employee PIN.
export default function TicketFloorEditor({
  floors,
  currentFloorId,
  saving,
  onSave,
  onCancel,
}: TicketFloorEditorProps) {
  const [selectedFloorId, setSelectedFloorId] = useState<string>(currentFloorId ?? "");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);

  const canSave =
    !saving &&
    Boolean(selectedFloorId) &&
    selectedFloorId !== currentFloorId &&
    pin.length === PIN_LENGTH;

  return (
    <div className="rounded-2xl border border-primary/20 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-xs font-bold uppercase tracking-wider text-primary">Select New Floor</p>
        <button
          type="button"
          onClick={onCancel}
          className="cursor-pointer text-xs font-semibold text-slate-400 transition-colors hover:text-red-500"
        >
          Cancel
        </button>
      </div>

      {floors.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">
          This property has no active floors.
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {floors.map((floor) => {
            const isSelected = floor.id === selectedFloorId;
            const isCurrent = floor.id === currentFloorId;
            return (
              <button
                key={floor.id}
                type="button"
                onClick={() => setSelectedFloorId(floor.id)}
                className={`relative cursor-pointer rounded-xl border px-2 py-2.5 text-sm font-extrabold transition ${
                  isSelected
                    ? "border-primary bg-primary text-white shadow-sm"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-primary/40 hover:bg-primary/5"
                }`}
              >
                {floor.name}
                {isCurrent && (
                  <span
                    className={`block text-[9px] font-bold uppercase tracking-wider ${
                      isSelected ? "text-white/80" : "text-slate-400"
                    }`}
                  >
                    Current
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-3">
        <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Authorization PIN
          <span className="ml-1 normal-case tracking-normal text-red-400">(required)</span>
        </label>
        <div className="relative">
          <input
            type={showPin ? "text" : "password"}
            inputMode="numeric"
            maxLength={PIN_LENGTH}
            value={pin}
            onChange={(e) => {
              const value = e.target.value;
              if (/^\d{0,4}$/.test(value)) setPin(value);
            }}
            placeholder="4-digit PIN"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 pr-12 text-sm font-medium text-slate-900 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
          />
          <button
            type="button"
            onClick={() => setShowPin(!showPin)}
            className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-xs font-semibold text-slate-400 hover:text-primary"
          >
            {showPin ? "Hide" : "Show"}
          </button>
        </div>
      </div>

      <div className="mt-3 flex justify-end">
        <button
          type="button"
          disabled={!canSave}
          onClick={() => onSave(selectedFloorId, pin)}
          className="cursor-pointer rounded-xl bg-primary px-5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40"
        >
          {saving ? "Saving..." : "Save Floor"}
        </button>
      </div>
    </div>
  );
}
