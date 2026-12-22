"use client"

import { useState, useEffect, useMemo } from "react"
import { DashboardLayout } from "@/components/dashboard-layout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ArrowLeft, Calendar, UserPlus, DollarSign } from "lucide-react"
import { RoomSwitchTile, type InventoryRoom } from "@/components/room-inventory-panel"
import { useRouter } from "next/navigation"
import { useAuth } from "@/lib/auth-context"
import { getAuthToken } from "@/lib/storage"
import { toast } from "sonner"
import { salesBlockedToastMessage } from "@/lib/business-verification"
import Link from "next/link"
import { LoadingSpinner } from "@/components/ui/loading-spinner"
import Flatpickr from "react-flatpickr"
import "flatpickr/dist/themes/light.css"

interface RoomType {
  id: number
  name: string
  price: number
  available_rooms: number
  total_rooms: number
  is_available: boolean
}

function addDaysYmd(ymd: string, days: number) {
  const [year, month, day] = ymd.split("-").map(Number)
  const date = new Date(year, month - 1, day + days)
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

function todayYmd() {
  const date = new Date()
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

export default function NewBookingPage() {
  const router = useRouter()
  const { businessId, logout } = useAuth()
  const [isLoading, setIsLoading] = useState(false)
  const [walkInLocked, setWalkInLocked] = useState(false)
  const [roomTypes, setRoomTypes] = useState<RoomType[]>([])
  const [loadingRoomTypes, setLoadingRoomTypes] = useState(false)
  const [inventoryRooms, setInventoryRooms] = useState<InventoryRoom[]>([])
  const [loadingRooms, setLoadingRooms] = useState(false)
  const [selectedRoomIds, setSelectedRoomIds] = useState<number[]>([])

  const [formData, setFormData] = useState({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    emer_first_name: "",
    emer_last_name: "",
    emer_phone: "",
    room_type_id: "",
    check_in_date: "",
    check_out_date: "",
    guests: "1",
    children: "0",
    number_of_rooms: "1",
    payment_method: "2", // POS
  })

  useEffect(() => {
    if (!businessId) return
    let cancelled = false
    const token = getAuthToken()
    const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"
    fetch(`${API_URL}/api/v1/user_businesses/${businessId}/subscription`, {
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    })
      .then(async (response) => {
        if (!response.ok) return
        const data = await response.json()
        if (!cancelled) setWalkInLocked(data.subscription?.walk_in_open === false)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [businessId])

  // Fetch available room types when dates change
  useEffect(() => {
    if (businessId && formData.check_in_date && formData.check_out_date) {
      // Validate that check-out date is after check-in date
      const checkIn = new Date(formData.check_in_date)
      const checkOut = new Date(formData.check_out_date)

      if (checkOut > checkIn) {
        fetchAvailableRoomTypes()
      } else {
        // Clear room types if dates are invalid
        setRoomTypes([])
      }
    }
  }, [businessId, formData.check_in_date, formData.check_out_date])

  const roomsNeeded = Math.max(1, Number(formData.number_of_rooms) || 1)

  useEffect(() => {
    setSelectedRoomIds([])
    setInventoryRooms([])
    if (!businessId || !formData.room_type_id || !formData.check_in_date || !formData.check_out_date) return

    const checkIn = new Date(formData.check_in_date)
    const checkOut = new Date(formData.check_out_date)
    if (checkOut <= checkIn) return

    let cancelled = false
    const token = getAuthToken()
    const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"
    setLoadingRooms(true)
    fetch(
      `${API_URL}/api/v1/user_businesses/${businessId}/room_types/${formData.room_type_id}/inventory?start_date=${formData.check_in_date}&end_date=${formData.check_out_date}`,
      { headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } },
    )
      .then(async (response) => {
        if (!response.ok) return
        const data = await response.json()
        if (!cancelled) setInventoryRooms(data.rooms || [])
      })
      .catch(() => {
        if (!cancelled) toast.error("Failed to load rooms for this type")
      })
      .finally(() => {
        if (!cancelled) setLoadingRooms(false)
      })

    return () => {
      cancelled = true
    }
  }, [businessId, formData.room_type_id, formData.check_in_date, formData.check_out_date])

  useEffect(() => {
    setSelectedRoomIds((ids) => ids.slice(0, roomsNeeded))
  }, [roomsNeeded])

  const availableInventoryRooms = useMemo(
    () => inventoryRooms.filter((room) => room.status === "available"),
    [inventoryRooms],
  )

  const fetchAvailableRoomTypes = async () => {
    try {
      setLoadingRoomTypes(true)
      const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"
      const token = getAuthToken()

      const response = await fetch(
        `${API_URL}/api/v1/user_businesses/${businessId}/available_room_types?start_date=${formData.check_in_date}&end_date=${formData.check_out_date}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      )

      if (response.ok) {
        const data = await response.json()
        setRoomTypes(data.room_types || [])
      } else {
        if (response.status === 401) {
          const errorData = await response.json().catch(() => ({}))
          if (errorData.errors?.[0]?.id === 'expiration' || errorData.message === 'Signature has expired') {
            toast.error("Session expired. Please login again.")
            logout()
            return
          }
        }
        const errorData = await response.json().catch(() => ({}))
        toast.error(errorData.errors || "Failed to fetch available room types")
      }
    } catch (error) {
      console.error("Failed to fetch room types:", error)
      toast.error("Failed to load available rooms")
    } finally {
      setLoadingRoomTypes(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!businessId) {
      toast.error("Business information not found. Please try logging in again.")
      return
    }

    if (walkInLocked) {
      toast.error("Walk-in reservations are locked until this business subscribes.")
      return
    }

    if (!formData.room_type_id) {
      toast.error("Please select a room type")
      return
    }

    if (selectedRoomIds.length !== roomsNeeded) {
      toast.error(`Select ${roomsNeeded} room${roomsNeeded === 1 ? "" : "s"} for this booking`)
      return
    }

    try {
      setIsLoading(true)
      const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"
      const token = getAuthToken()

      const reservationData = {
        reservation: {
          other_first_name: formData.first_name,
          other_last_name: formData.last_name,
          other_email_address: formData.email,
          other_phone_number: formData.phone,
          emer_first_name: formData.emer_first_name,
          emer_last_name: formData.emer_last_name,
          emer_phone_number: formData.emer_phone,
          start_date: formData.check_in_date,
          end_date: formData.check_out_date,
          guests: formData.guests,
          children: formData.children,
          number_of_room: roomsNeeded,
          room_ids: selectedRoomIds,
          payment_method: formData.payment_method,
        },
      }

      const response = await fetch(
        `${API_URL}/api/v1/user_businesses/${businessId}/room_types/${formData.room_type_id}/reservations`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(reservationData),
        }
      )

      const data = await response.json()

      if (response.ok) {
        toast.success(data.message || "Booking created successfully")
        const bookingId =
          data.reservations?.[0]?.booking_id ||
          data.data?.booking_id ||
          data.booking_id ||
          data.reservation?.booking_id ||
          data.data?.reservation?.booking_id

        if (bookingId) {
          router.push(`/dashboard/bookings/success?booking_id=${bookingId}`)
        } else {
          // Fallback if ID can't be found, just go to list but show success
          router.push("/dashboard/bookings")
        }
      } else {
        if (response.status === 401) {
          if (data.errors?.[0]?.id === 'expiration' || data.message === 'Signature has expired') {
            toast.error("Session expired. Please login again.")
            logout()
            return
          }
        }
        toast.error(
          salesBlockedToastMessage(data) ||
            (typeof data.error === "string" && data.error) ||
            data.error?.message ||
            (typeof data.errors === "string" && data.errors) ||
            (Array.isArray(data.errors) ? data.errors.join(", ") : null) ||
            "Failed to create booking"
        )
      }
    } catch (error) {
      console.error("Failed to create booking:", error)
      toast.error("An unexpected error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  const nights =
    formData.check_in_date && formData.check_out_date
      ? Math.max(
          1,
          Math.ceil(
            (new Date(formData.check_out_date).getTime() -
              new Date(formData.check_in_date).getTime()) /
              (1000 * 60 * 60 * 24),
          ),
        )
      : 0

  const selectedRoom = roomTypes.find((r) => r.id.toString() === formData.room_type_id)
  const roomPrice = selectedRoom?.price || 0
  const totalDue =
    selectedRoom && nights > 0
      ? roomPrice * Number(formData.number_of_rooms) * nights
      : null

  // Show error if no business is selected
  if (!businessId) {
    return (
      <DashboardLayout activeTab="bookings">
        <div className="h-full flex items-center justify-center">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm max-w-md">
            <p className="text-sm text-muted-foreground">
              Business information not found. Please try logging in again.
            </p>
            <Button asChild className="mt-4" variant="outline">
              <Link href="/dashboard">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Dashboard
              </Link>
            </Button>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout activeTab="bookings">
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden">
        <div className="shrink-0">
          <Link
            href="/dashboard"
            className="inline-flex items-center text-xs font-medium text-slate-500 hover:text-indigo-600 transition-colors mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5 mr-1" />
            Dashboard
          </Link>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            New Reservation
          </h1>
          {walkInLocked && (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              <p>Walk-in reservations are locked until this business subscribes.</p>
              <Link href="/dashboard/subscription" className="mt-1 inline-block font-medium text-indigo-700 hover:text-indigo-800">
                Open subscription
              </Link>
            </div>
          )}
        </div>

        <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 overflow-hidden">
          <form
            id="new-booking-form"
            onSubmit={handleSubmit}
            className="flex-1 min-h-0 min-w-0 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-sm"
          >
            <div className="px-4 py-2.5 border-b border-slate-100 flex items-center gap-2 sticky top-0 bg-white z-10">
              <UserPlus className="w-3.5 h-3.5 text-indigo-600" />
              <h2 className="text-sm font-semibold text-slate-900">Guest</h2>
            </div>

            <div className="p-3 sm:p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="first_name" className="text-xs text-slate-600">
                    First name <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="first_name"
                    required
                    value={formData.first_name}
                    onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                    placeholder="John"
                    className="h-10"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="last_name" className="text-xs text-slate-600">
                    Last name <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="last_name"
                    required
                    value={formData.last_name}
                    onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                    placeholder="Doe"
                    className="h-10"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="email" className="text-xs text-slate-600">
                    Email <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="john@example.com"
                    className="h-10"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="phone" className="text-xs text-slate-600">
                    Phone <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="phone"
                    type="tel"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+234..."
                    className="h-10"
                  />
                </div>
              </div>

              <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400 pt-1">
                Emergency contact
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="emer_first_name" className="text-xs text-slate-600">
                    First name <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="emer_first_name"
                    required
                    value={formData.emer_first_name}
                    onChange={(e) => setFormData({ ...formData, emer_first_name: e.target.value })}
                    className="h-10"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="emer_last_name" className="text-xs text-slate-600">
                    Last name <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="emer_last_name"
                    required
                    value={formData.emer_last_name}
                    onChange={(e) => setFormData({ ...formData, emer_last_name: e.target.value })}
                    className="h-10"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="emer_phone" className="text-xs text-slate-600">
                    Phone <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="emer_phone"
                    required
                    value={formData.emer_phone}
                    onChange={(e) => setFormData({ ...formData, emer_phone: e.target.value })}
                    className="h-10"
                  />
                </div>
              </div>
            </div>

            <div className="px-4 py-2.5 border-y border-slate-100 flex items-center gap-2 bg-slate-50/80">
              <Calendar className="w-3.5 h-3.5 text-indigo-600" />
              <h2 className="text-sm font-semibold text-slate-900">Stay</h2>
            </div>

            <div className="p-3 sm:p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="check_in_date" className="text-xs text-slate-600">
                    Check-in <span className="text-rose-500">*</span>
                  </Label>
                  <Flatpickr
                    id="check_in_date"
                    value={formData.check_in_date}
                    onChange={([date]) => {
                      if (date) {
                        const offset = date.getTimezoneOffset()
                        const adjustedDate = new Date(date.getTime() - offset * 60 * 1000)
                        const check_in_date = adjustedDate.toISOString().split("T")[0]
                        const check_out_date =
                          formData.check_out_date && formData.check_out_date <= check_in_date
                            ? ""
                            : formData.check_out_date
                        setFormData({
                          ...formData,
                          check_in_date,
                          check_out_date,
                        })
                      }
                    }}
                    options={{
                      minDate: "today",
                      dateFormat: "Y-m-d",
                      disableMobile: true,
                    }}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    placeholder="Select date"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="check_out_date" className="text-xs text-slate-600">
                    Check-out <span className="text-rose-500">*</span>
                  </Label>
                  <Flatpickr
                    id="check_out_date"
                    value={formData.check_out_date}
                    onChange={([date]) => {
                      if (date) {
                        const offset = date.getTimezoneOffset()
                        const adjustedDate = new Date(date.getTime() - offset * 60 * 1000)
                        setFormData({
                          ...formData,
                          check_out_date: adjustedDate.toISOString().split("T")[0],
                        })
                      }
                    }}
                    options={{
                      minDate: addDaysYmd(formData.check_in_date || todayYmd(), 1),
                      dateFormat: "Y-m-d",
                      disableMobile: true,
                    }}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    placeholder="Select date"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label htmlFor="room_type_id" className="text-xs text-slate-600">
                    Room type <span className="text-rose-500">*</span>
                  </Label>
                  <Select
                    value={formData.room_type_id}
                    onValueChange={(value) => {
                      setSelectedRoomIds([])
                      setFormData({ ...formData, room_type_id: value })
                    }}
                    disabled={
                      loadingRoomTypes ||
                      !formData.check_in_date ||
                      !formData.check_out_date
                    }
                  >
                    <SelectTrigger className="w-full bg-white h-10">
                      <SelectValue
                        placeholder={
                          !formData.check_in_date || !formData.check_out_date
                            ? "Select dates first"
                            : loadingRoomTypes
                              ? "Loading…"
                              : "Select room type"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {roomTypes.map((roomType) => (
                        <SelectItem key={roomType.id} value={roomType.id.toString()}>
                          <span className="font-medium mr-2">{roomType.name}</span>
                          <span className="text-slate-500 text-xs">
                            ₦{roomType.price.toLocaleString()} · {roomType.available_rooms} left
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {formData.check_in_date &&
                    formData.check_out_date &&
                    roomTypes.length === 0 &&
                    !loadingRoomTypes && (
                      <p className="text-xs text-rose-600 font-medium">
                        No rooms available for these dates
                      </p>
                    )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs text-slate-600">Adults</Label>
                  <Input
                    type="number"
                    min="1"
                    className="h-10"
                    value={formData.guests}
                    onChange={(e) => setFormData({ ...formData, guests: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-slate-600">Children</Label>
                  <Input
                    type="number"
                    min="0"
                    className="h-10"
                    value={formData.children}
                    onChange={(e) => setFormData({ ...formData, children: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-slate-600">Rooms</Label>
                  <Input
                    type="number"
                    min="1"
                    className="h-10"
                    value={formData.number_of_rooms}
                    onChange={(e) => setFormData({ ...formData, number_of_rooms: e.target.value })}
                  />
                </div>
              </div>

              {formData.room_type_id && formData.check_in_date && formData.check_out_date ? (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-xs text-slate-600">
                      Select rooms <span className="text-rose-500">*</span>
                    </Label>
                    <span className="text-[11px] tabular-nums text-slate-500">
                      {selectedRoomIds.length} of {roomsNeeded} selected
                    </span>
                  </div>
                  {loadingRooms ? (
                    <div className="flex justify-center py-6">
                      <LoadingSpinner size={24} />
                    </div>
                  ) : availableInventoryRooms.length === 0 ? (
                    <p className="text-xs text-rose-600 font-medium">No available rooms for this type and dates</p>
                  ) : (
                    <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-1.5">
                      {inventoryRooms.map((room) => {
                        const selected = selectedRoomIds.includes(room.id)
                        const available = room.status === "available"
                        const atLimit = !selected && selectedRoomIds.length >= roomsNeeded
                        return (
                          <RoomSwitchTile
                            key={room.id}
                            room={room}
                            compact
                            disabled={!available || atLimit}
                            selectedDest={selected}
                            selectedGuest={false}
                            onClick={() => {
                              if (!available) return
                              setSelectedRoomIds((ids) => {
                                if (ids.includes(room.id)) return ids.filter((id) => id !== room.id)
                                if (ids.length >= roomsNeeded) return ids
                                return [...ids, room.id]
                              })
                            }}
                          />
                        )
                      })}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </form>

          <aside className="w-full lg:w-96 shrink-0 flex flex-col rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden min-h-0 lg:h-full">
            <div className="px-4 py-2.5 border-b border-slate-100 flex items-center gap-2">
              <DollarSign className="w-3.5 h-3.5 text-indigo-600" />
              <h2 className="text-sm font-semibold text-slate-900">Summary</h2>
            </div>

            <div className="flex-1 p-4 space-y-3 text-sm overflow-y-auto">
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Room</span>
                <span className="font-medium text-right text-slate-900 truncate">
                  {selectedRoom?.name || "—"}
                </span>
              </div>
              {selectedRoomIds.length > 0 && (
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">Numbers</span>
                  <span className="font-medium text-right text-slate-900 tabular-nums">
                    {inventoryRooms
                      .filter((room) => selectedRoomIds.includes(room.id))
                      .map((room) => `R${room.number}`)
                      .join(", ")}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Rate</span>
                <span className="font-medium tabular-nums">
                  {selectedRoom ? `₦${roomPrice.toLocaleString()}` : "—"}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Rooms × nights</span>
                <span className="font-medium tabular-nums">
                  {selectedRoom && nights > 0
                    ? `${formData.number_of_rooms} × ${nights}`
                    : "—"}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Guests</span>
                <span className="font-medium tabular-nums">
                  {formData.guests} adult{formData.guests === "1" ? "" : "s"}
                  {Number(formData.children) > 0 ? `, ${formData.children} child` : ""}
                </span>
              </div>

              <div className="pt-3 border-t border-dashed border-slate-200">
                <div className="flex justify-between items-end gap-3">
                  <span className="text-sm font-semibold text-slate-900">Total due</span>
                  <span className="text-2xl font-semibold tabular-nums text-indigo-600 leading-none">
                    {totalDue != null ? `₦${totalDue.toLocaleString()}` : "—"}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50/80 space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-600">Payment</Label>
                <Select
                  value={formData.payment_method}
                  onValueChange={(value) => setFormData({ ...formData, payment_method: value })}
                >
                  <SelectTrigger className="w-full bg-white h-10">
                    <SelectValue placeholder="Select method" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="2">POS Terminal</SelectItem>
                    <SelectItem value="3">Cash Payment</SelectItem>
                    <SelectItem value="4">Bank Transfer</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button
                type="button"
                disabled={isLoading || walkInLocked || selectedRoomIds.length !== roomsNeeded}
                className="w-full h-10 rounded-lg bg-indigo-600 hover:bg-indigo-700 font-semibold"
                onClick={() => {
                  const form = document.getElementById("new-booking-form") as HTMLFormElement | null
                  form?.requestSubmit()
                }}
              >
                {isLoading ? (
                  <LoadingSpinner size={18} className="text-white" />
                ) : (
                  "Confirm Reservation"
                )}
              </Button>
            </div>
          </aside>
        </div>
      </div>
    </DashboardLayout>
  )
}
