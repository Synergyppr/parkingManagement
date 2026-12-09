"use client";

import { useState } from "react";
import Swal from "sweetalert2";
import { FaLayerGroup, FaPen, FaPlus, FaTrash } from "react-icons/fa6";

import ModalInput from "./elements/ModalInput";
import { useParkingFloors } from "../hooks/useParkingFloors";
import type { ParkingFloor } from "../types";

const DEFAULT_PRIMARY_COLOR = "#d6a800";

const getPrimaryThemeColor = () =>
  typeof window === "undefined"
    ? DEFAULT_PRIMARY_COLOR
    : getComputedStyle(document.documentElement).getPropertyValue("--primary").trim() ||
      DEFAULT_PRIMARY_COLOR;

interface ParkingFloorsManagerProps {
  propertyId: string;
}

interface FloorFormState {
  id?: string;
  name: string;
  displayOrder: string;
  isActive: boolean;
}

const EMPTY_FORM: FloorFormState = { name: "", displayOrder: "", isActive: true };

// Floors configuration shown inside the property form when the property is
// multi-level. Data access lives in useParkingFloors; this renders and
// collects input only.
export default function ParkingFloorsManager({ propertyId }: ParkingFloorsManagerProps) {
  const { floors, loading, saving, nextDisplayOrder, saveFloor, toggleFloorActive, deleteFloor } =
    useParkingFloors(propertyId);

  const [form, setForm] = useState<FloorFormState>(EMPTY_FORM);
  const isEditing = Boolean(form.id);
  const displayOrderValue = form.displayOrder === "" ? String(nextDisplayOrder) : form.displayOrder;

  const showError = (message?: string) =>
    Swal.fire({
      icon: "error",
      title: "Error",
      text: message || "Something went wrong.",
      confirmButtonColor: getPrimaryThemeColor(),
    });

  const resetForm = () => setForm(EMPTY_FORM);

  const handleSubmit = async () => {
    const name = form.name.trim();
    const displayOrder = Number(displayOrderValue);

    if (!name) {
      Swal.fire({
        icon: "warning",
        title: "Floor name required",
        text: "Enter a name for the floor (e.g. Level 1, P2, Rooftop).",
        confirmButtonColor: getPrimaryThemeColor(),
      });
      return;
    }
    if (!Number.isInteger(displayOrder) || displayOrder < 0) {
      Swal.fire({
        icon: "warning",
        title: "Invalid order",
        text: "Display order must be a whole number of 0 or more.",
        confirmButtonColor: getPrimaryThemeColor(),
      });
      return;
    }

    const result = await saveFloor({ id: form.id, name, displayOrder, isActive: form.isActive });
    if (result.ok) resetForm();
    else showError(result.message);
  };

  const handleEdit = (floor: ParkingFloor) =>
    setForm({
      id: floor.id,
      name: floor.name,
      displayOrder: String(floor.displayOrder),
      isActive: floor.isActive,
    });

  const handleToggle = async (floor: ParkingFloor) => {
    const result = await toggleFloorActive(floor);
    if (!result.ok) showError(result.message);
  };

  const handleDelete = async (floor: ParkingFloor) => {
    const { isConfirmed } = await Swal.fire({
      icon: "warning",
      title: `Delete "${floor.name}"?`,
      text: "This floor will be removed from the property.",
      showCancelButton: true,
      confirmButtonText: "Delete",
      confirmButtonColor: "#dc2626",
      cancelButtonText: "Cancel",
    });
    if (!isConfirmed) return;

    const result = await deleteFloor(floor.id);
    if (!result.ok) showError(result.message);
    else if (form.id === floor.id) resetForm();
  };

  return (
    <div className="overflow-hidden rounded-3xl border border-slate-200 bg-slate-50/70">
      <div className="flex items-center gap-3 border-b border-slate-200 bg-white/80 px-4 py-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <FaLayerGroup className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-extrabold text-slate-950">Parking Floors</p>
          <p className="mt-0.5 text-xs leading-5 text-slate-500">
            Floors employees can choose when parking a vehicle. Lower order shows first.
          </p>
        </div>
      </div>

      <div className="space-y-4 p-4">
        {/* Create / edit form */}
        <div className="rounded-2xl border border-slate-200 bg-white p-3">
          <p className="mb-3 text-[10px] font-black uppercase tracking-[0.22em] text-slate-400">
            {isEditing ? "Edit floor" : "Add floor"}
          </p>

          <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-[1fr_8rem]">
            <ModalInput
              id="floorName"
              name="floorName"
              label="Floor Name"
              value={form.name}
              maxLength={50}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
            />
            <ModalInput
              id="floorDisplayOrder"
              name="floorDisplayOrder"
              label="Order"
              value={displayOrderValue}
              maxLength={3}
              onChange={(e) => {
                const value = e.target.value;
                if (/^\d{0,3}$/.test(value)) setForm((prev) => ({ ...prev, displayOrder: value }));
              }}
            />
          </div>

          <div className="flex gap-2">
            {isEditing && (
              <button
                type="button"
                onClick={resetForm}
                disabled={saving}
                className="h-10 flex-1 cursor-pointer rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 transition hover:border-primary/30 hover:text-primary disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </button>
            )}
            <button
              type="button"
              onClick={handleSubmit}
              disabled={saving}
              className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary text-xs font-black text-white transition hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60"
            >
              {!isEditing && <FaPlus className="h-3 w-3" />}
              {saving ? "Saving..." : isEditing ? "Update Floor" : "Add Floor"}
            </button>
          </div>
        </div>

        {/* Floor list */}
        {loading ? (
          <div className="flex min-h-20 items-center justify-center">
            <div className="h-6 w-6 animate-spin rounded-full border-4 border-slate-200 border-t-primary" />
          </div>
        ) : floors.length === 0 ? (
          <div className="flex min-h-20 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white px-4 text-center text-xs text-slate-500">
            No floors yet. Add the first floor above.
          </div>
        ) : (
          <ul className="space-y-2">
            {floors.map((floor) => (
              <li
                key={floor.id}
                className={`flex items-center gap-3 rounded-2xl border bg-white px-3 py-2.5 ${
                  form.id === floor.id ? "border-primary/40" : "border-slate-200"
                } ${floor.isActive ? "" : "opacity-60"}`}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-black text-slate-600">
                  {floor.displayOrder}
                </span>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-900">{floor.name}</p>
                  <p className="text-[11px] font-semibold text-slate-400">
                    {floor.isActive ? "Active" : "Inactive"}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={floor.isActive}
                  aria-label={`Toggle ${floor.name} active`}
                  disabled={saving}
                  onClick={() => handleToggle(floor)}
                  className={`relative flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-all duration-300 disabled:cursor-not-allowed ${
                    floor.isActive ? "bg-primary" : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`absolute h-4 w-4 rounded-full bg-white shadow-md transition-transform duration-300 ${
                      floor.isActive ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>

                <button
                  type="button"
                  aria-label={`Edit ${floor.name}`}
                  disabled={saving}
                  onClick={() => handleEdit(floor)}
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-primary disabled:cursor-not-allowed"
                >
                  <FaPen className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  aria-label={`Delete ${floor.name}`}
                  disabled={saving}
                  onClick={() => handleDelete(floor)}
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed"
                >
                  <FaTrash className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
