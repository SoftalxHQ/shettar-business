"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { ArrowLeft, ArrowRight, Mail, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { LoadingSpinner } from "@/components/ui/loading-spinner"
import { cn } from "@/lib/utils"
import api, { ApiError } from "@/lib/api-client"
import { type RoomTypeAvailability } from "@/lib/mock-data"

export type InventoryRoomStatus = "available" | "booked" | "occupied" | "unavailable"

export type InventoryRoom = {
  id: number
  number: number
  guest_visible: boolean
  status: InventoryRoomStatus
  reservation: {
    id: number
    booking_id: string
    display_booking_id: string
    guest_name: string
    booking_source: string | null
    occupied: boolean
    checked_in: boolean
    can_switch: boolean
    switch_hold: boolean
  } | null
}

type InventoryPayload = {
  room_type_id: number
  room_type_name: string
  price: number
  rooms: InventoryRoom[]
}

type SwitchPreview = {
  applied?: boolean
  expires_at?: string
  guest_email?: string
  from_room_number: number
  from_room_type: string
  to_room_number: number
  to_room_type: string
  nights: number
  balance_due: number
}

type SwitchGuest = {
  bookingId: string
  guestName: string
  roomNumber: number
  roomTypeId: number
  roomTypeName: string
  price: number
  bookingSource: string | null
}

const STATUS_SCREEN: Record<InventoryRoomStatus, { screen: string; text: string; plate: string; label: string }> = {
  available: {
    screen: "bg-emerald-950/90 shadow-inner",
    text: "text-emerald-300",
    plate: "border-slate-300 bg-slate-100",
    label: "Available",
  },
  booked: {
    screen: "bg-amber-950/90 shadow-inner",
    text: "text-amber-300",
    plate: "border-slate-300 bg-slate-100",
    label: "Booked",
  },
  occupied: {
    screen: "bg-indigo-950/90 shadow-inner",
    text: "text-indigo-300",
    plate: "border-slate-300 bg-slate-100",
    label: "Occupied",
  },
  unavailable: {
    screen: "bg-slate-800 shadow-inner",
    text: "text-slate-400",
    plate: "border-slate-200 bg-slate-100/80",
    label: "Offline",
  },
}

function formatNaira(value: number) {
  return `₦${Number(value).toLocaleString()}`
}

function stayNights(startDate: string, endDate: string) {
  const start = new Date(`${startDate}T00:00:00`)
  const end = new Date(`${endDate}T00:00:00`)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 1
  return Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)))
}

export function RoomSwitchTile({
  room,
  disabled,
  selectedDest,
  selectedGuest,
  onClick,
  compact = false,
}: {
  room: InventoryRoom
  disabled: boolean
  selectedDest: boolean
  selectedGuest: boolean
  onClick: () => void
  compact?: boolean
}) {
  const style = STATUS_SCREEN[room.status]

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "aspect-square text-left shadow-sm transition-all",
        "bg-gradient-to-b from-slate-50 to-slate-200/80",
        compact ? "rounded-xl border p-1.5" : "rounded-[1.35rem] border-2 p-2.5",
        style.plate,
        !disabled && "hover:-translate-y-0.5 hover:shadow-md cursor-pointer",
        disabled && "cursor-default opacity-90",
        selectedDest && "ring-2 ring-indigo-500 border-indigo-400",
        selectedGuest && "ring-2 ring-amber-400 border-amber-300",
      )}
    >
      <div className="flex h-full flex-col">
        <div
          className={cn(
            "text-center ring-1 ring-black/20",
            compact ? "rounded-md px-1 py-0.5" : "rounded-lg px-1.5 py-1.5",
            style.screen,
          )}
        >
          <span
            className={cn(
              "block font-semibold uppercase leading-none",
              compact ? "text-[8px] tracking-[0.1em]" : "text-[10px] tracking-[0.14em]",
              style.text,
            )}
          >
            {style.label}
          </span>
        </div>
        <div className="flex flex-1 items-center justify-center">
          <span
            className={cn(
              "font-bold tabular-nums tracking-tight text-slate-900 leading-none",
              compact ? "text-lg" : "text-2xl",
            )}
          >
            R{room.number}
          </span>
        </div>
      </div>
    </button>
  )
}

export function RoomInventoryPanel({
  businessId,
  roomType,
  roomTypes,
  startDate,
  endDate,
  onBack,
  onSwitched,
}: {
  businessId: string
  roomType: RoomTypeAvailability
  roomTypes: RoomTypeAvailability[]
  startDate: string
  endDate: string
  onBack: () => void
  onSwitched: () => void
}) {
  const [inventory, setInventory] = useState<InventoryPayload | null>(null)
  const [viewType, setViewType] = useState<RoomTypeAvailability>(roomType)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [switchGuest, setSwitchGuest] = useState<SwitchGuest | null>(null)
  const [destRoom, setDestRoom] = useState<InventoryRoom | null>(null)
  const [preview, setPreview] = useState<SwitchPreview | null>(null)
  const [code, setCode] = useState("")
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "pos" | "transfer">("cash")
  const [sending, setSending] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const loadInventory = useCallback(
    async (typeId: number) => {
      if (!businessId || !startDate || !endDate) return
      setLoading(true)
      setError(null)
      try {
        const data = await api.getBusinessData<InventoryPayload>(
          `/api/v1/user_businesses/${businessId}/room_types/${typeId}/inventory?start_date=${startDate}&end_date=${endDate}`,
        )
        setInventory(data)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load rooms")
      } finally {
        setLoading(false)
      }
    },
    [businessId, startDate, endDate],
  )

  useEffect(() => {
    if (!roomType.room_type_id) return
    setViewType(roomType)
    setSwitchGuest(null)
    setDestRoom(null)
    setPreview(null)
    setCode("")
    setError(null)
    void loadInventory(roomType.room_type_id)
  }, [roomType, loadInventory])

  const eligibleDestTypes = useMemo(() => {
    if (!switchGuest) return []
    return roomTypes.filter(
      (rt) => rt.room_type_id && Number(rt.price ?? 0) >= switchGuest.price,
    )
  }, [roomTypes, switchGuest])

  const resetSwitch = () => {
    setSwitchGuest(null)
    setDestRoom(null)
    setPreview(null)
    setCode("")
  }

  const handleRoomClick = (room: InventoryRoom) => {
    if (room.status === "unavailable") return

    if (room.status === "available") {
      if (!switchGuest) return
      if (Number(viewType.price ?? 0) < switchGuest.price) return
      setDestRoom(room)
      setPreview(null)
      setCode("")
      return
    }

    if (room.reservation?.can_switch) {
      setSwitchGuest({
        bookingId: room.reservation.booking_id,
        guestName: room.reservation.guest_name,
        roomNumber: room.number,
        roomTypeId: inventory?.room_type_id ?? roomType.room_type_id ?? 0,
        roomTypeName: inventory?.room_type_name ?? roomType.type,
        price: Number(inventory?.price ?? roomType.price ?? 0),
        bookingSource: room.reservation.booking_source,
      })
      setDestRoom(null)
      setPreview(null)
      setCode("")
    }
  }

  const walkInSwitch = switchGuest?.bookingSource === "walk_in"
  const walkInUpgrade = Boolean(walkInSwitch && switchGuest && Number(viewType.price ?? 0) > switchGuest.price)
  const nights = stayNights(startDate, endDate)
  const localBalanceDue =
    switchGuest && destRoom
      ? nights * Math.max(0, Number(viewType.price ?? 0) - switchGuest.price)
      : 0
  const balanceDue = preview ? Number(preview.balance_due) : localBalanceDue
  const displayNights = preview?.nights ?? nights

  const finishSwitch = () => {
    resetSwitch()
    onSwitched()
    if (viewType.room_type_id) void loadInventory(viewType.room_type_id)
  }

  const sendCode = async () => {
    if (!switchGuest || !destRoom) return
    setSending(true)
    setError(null)
    try {
      const body: { to_room_id: number; payment_method?: string } = { to_room_id: destRoom.id }
      if (walkInUpgrade) body.payment_method = paymentMethod
      const response = await api.postBusinessData<{ data: SwitchPreview }>(
        `/api/v1/user_businesses/${businessId}/reservations/${switchGuest.bookingId}/room_switches`,
        body,
      )
      if (response.data?.applied) {
        finishSwitch()
        return
      }
      setPreview(response.data)
    } catch (err) {
      setError(err instanceof ApiError || err instanceof Error ? err.message : walkInSwitch ? "Could not switch room" : "Could not send code")
    } finally {
      setSending(false)
    }
  }

  const confirmSwitch = async () => {
    if (!switchGuest || !preview) return
    setConfirming(true)
    setError(null)
    try {
      const body: { code: string; payment_method?: string } = { code: code.trim() }
      if (preview.balance_due > 0) body.payment_method = paymentMethod
      await api.postBusinessData(
        `/api/v1/user_businesses/${businessId}/reservations/${switchGuest.bookingId}/room_switches/confirm`,
        body,
      )
      finishSwitch()
    } catch (err) {
      setError(err instanceof ApiError || err instanceof Error ? err.message : "Could not switch room")
    } finally {
      setConfirming(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => { resetSwitch(); onBack() }}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Types
        </button>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900 truncate">{viewType.type}</p>
          <p className="text-[11px] text-slate-500">
            {inventory
              ? `${inventory.rooms.filter((r) => r.status === "available").length} available · ${inventory.rooms.length} rooms`
              : "Loading rooms…"}
          </p>
        </div>
      </div>

      {switchGuest && (
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 px-3 py-2 text-sm text-slate-700">
          Switching <span className="font-semibold">{switchGuest.guestName}</span>
          {" "}from Room {switchGuest.roomNumber} ({switchGuest.roomTypeName}). Pick an available room at the same or higher rate.
          <button type="button" className="ml-2 text-xs font-semibold text-indigo-700" onClick={resetSwitch}>
            Cancel
          </button>
        </div>
      )}

      {switchGuest && eligibleDestTypes.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {eligibleDestTypes.map((rt) => (
            <button
              key={rt.room_type_id}
              type="button"
              onClick={() => {
                setViewType(rt)
                setDestRoom(null)
                setPreview(null)
                if (rt.room_type_id) void loadInventory(rt.room_type_id)
              }}
              className={cn(
                "rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                viewType.room_type_id === rt.room_type_id
                  ? "border-indigo-300 bg-indigo-50 text-indigo-800"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
              )}
            >
              {rt.type}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <LoadingSpinner size={32} />
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-2.5 content-start">
          {(inventory?.rooms ?? []).map((room) => {
            const selectableDest =
              !!switchGuest &&
              room.status === "available" &&
              Number(viewType.price ?? 0) >= switchGuest.price
            const selectedDest = destRoom?.id === room.id
            const selectedGuest =
              !!switchGuest &&
              room.reservation?.booking_id === switchGuest.bookingId &&
              room.number === switchGuest.roomNumber
            const disabled =
              room.status === "unavailable" ||
              (room.status === "available" && !selectableDest) ||
              (room.status !== "available" && !room.reservation?.can_switch)

            return (
              <RoomSwitchTile
                key={room.id}
                room={room}
                disabled={disabled}
                selectedDest={selectedDest}
                selectedGuest={selectedGuest}
                onClick={() => handleRoomClick(room)}
              />
            )
          })}
        </div>
      )}

      {destRoom && switchGuest && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-slate-900">Confirm room switch</p>
              <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                Room {switchGuest.roomNumber}
                <ArrowRight className="h-3 w-3" />
                Room {destRoom.number}
                {viewType.room_type_id !== switchGuest.roomTypeId ? ` (${viewType.type})` : ""}
              </p>
            </div>
            <button type="button" onClick={() => { setDestRoom(null); setPreview(null) }} className="text-slate-400 hover:text-slate-600">
              <X className="h-4 w-4" />
            </button>
          </div>

          {(preview || walkInSwitch) && (
            <p className="text-sm text-slate-700">
              {displayNights} night{displayNights === 1 ? "" : "s"}
              {balanceDue > 0 ? (
                <>
                  {" · Collect "}
                  <span className="font-bold tabular-nums text-slate-900">{formatNaira(balanceDue)}</span>
                  {" at the desk"}
                </>
              ) : (
                " · no extra charge"
              )}
              {preview?.guest_email ? (
                <span className="block text-xs text-slate-500 mt-0.5">
                  Code sent to {preview.guest_email}
                </span>
              ) : walkInSwitch ? (
                <span className="block text-xs text-slate-500 mt-0.5">
                  The guest is notified by email if one is on file.
                </span>
              ) : null}
            </p>
          )}

          {balanceDue > 0 && (
            <div className="flex gap-1.5">
              {(["cash", "pos", "transfer"] as const).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={cn(
                    "rounded-lg border px-2.5 py-1 text-xs font-medium capitalize",
                    paymentMethod === method
                      ? "border-indigo-300 bg-white text-indigo-800"
                      : "border-slate-200 bg-white text-slate-600",
                  )}
                >
                  {method === "pos" ? "POS" : method}
                </button>
              ))}
            </div>
          )}

          {walkInSwitch ? (
            <Button
              type="button"
              className="bg-indigo-600 hover:bg-indigo-700"
              disabled={sending}
              onClick={() => void sendCode()}
            >
              {sending ? "Switching…" : "Switch room"}
            </Button>
          ) : preview ? (
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                inputMode="numeric"
                maxLength={6}
                placeholder="6-digit code"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="font-mono tracking-widest"
              />
              <Button
                type="button"
                className="bg-indigo-600 hover:bg-indigo-700"
                disabled={code.length !== 6 || confirming}
                onClick={() => void confirmSwitch()}
              >
                {confirming ? "Switching…" : "Apply switch"}
              </Button>
              <Button type="button" variant="outline" disabled={sending} onClick={() => void sendCode()}>
                Resend
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              className="bg-indigo-600 hover:bg-indigo-700"
              disabled={sending}
              onClick={() => void sendCode()}
            >
              <Mail className="h-4 w-4 mr-1.5" />
              {sending ? "Sending…" : "Email verification code"}
            </Button>
          )}
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  )
}
