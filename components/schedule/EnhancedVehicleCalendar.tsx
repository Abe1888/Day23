'use client'

import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react'
import { 
  Calendar, Clock, MapPin, Truck, Navigation, Fuel, CheckCircle2, AlertTriangle, 
  Activity, Target, RefreshCw, Filter, Search, ChevronLeft, ChevronRight,
  Users, Edit, Save, X, Move, RotateCcw, AlertCircle, Info, Plus, Trash2
} from 'lucide-react'
import { useVehiclesSWR, useLocationsSWR, useTeamMembersSWR } from '@/lib/hooks/useSWR'
import { supabase } from '@/lib/supabase/client'
import { Vehicle, Location, TeamMember } from '@/lib/supabase/types'
import { useProjectSettings } from '@/lib/hooks/useProjectSettings'
import { calculateDateForDay } from '@/lib/utils/projectUtils'

// Time slots available for scheduling
const TIME_SLOTS = [
  '08:00-10:00', '10:00-12:00', '12:00-14:00', 
  '14:00-16:00', '16:00-18:00', '18:00-20:00'
]

interface CalendarEvent extends Vehicle {
  displayTitle: string
  color: string
  textColor: string
  startTime: string
  endTime: string
}

interface DragState {
  isDragging: boolean
  draggedVehicle: Vehicle | null
  dragOffset: { x: number, y: number }
  dragPosition: { x: number, y: number }
  targetDay: number | null
  targetTimeSlot: string | null
}

const EnhancedVehicleCalendar: React.FC = () => {
  const { data: vehicles = [], isLoading, mutate: refetchVehicles } = useVehiclesSWR()
  const { data: locations = [] } = useLocationsSWR()
  const { data: teamMembers = [] } = useTeamMembersSWR()
  const { projectSettings } = useProjectSettings()

  // Calendar state
  const [currentWeek, setCurrentWeek] = useState(0)
  const [selectedLocation, setSelectedLocation] = useState<string>('All')
  const [selectedStatus, setSelectedStatus] = useState<string>('All')
  const [searchTerm, setSearchTerm] = useState('')
  const [viewMode, setViewMode] = useState<'week' | 'month'>('week')

  // Drag and drop state
  const [dragState, setDragState] = useState<DragState>({
    isDragging: false,
    draggedVehicle: null,
    dragOffset: { x: 0, y: 0 },
    dragPosition: { x: 0, y: 0 },
    targetDay: null,
    targetTimeSlot: null
  })

  // Refs for drag and drop
  const calendarRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<HTMLDivElement>(null)

  // Project settings
  const projectStartDate = projectSettings?.project_start_date || new Date().toISOString().split('T')[0]
  const totalDays = 21 // 3-week project
  const daysPerWeek = 7
  const totalWeeks = Math.ceil(totalDays / daysPerWeek)

  // Calculate current week days
  const getCurrentWeekDays = useMemo(() => {
    const start = currentWeek * daysPerWeek + 1
    const end = Math.min(start + daysPerWeek - 1, totalDays)
    const days = []
    for (let day = start; day <= end; day++) {
      days.push(day)
    }
    console.log(`Current week ${currentWeek}, showing days:`, days)
    return days
  }, [currentWeek, totalDays, daysPerWeek])

  // Filter vehicles based on current filters
  const filteredVehicles = useMemo(() => {
    console.log('Raw vehicles data:', vehicles)
    console.log('Selected filters:', { selectedLocation, selectedStatus, searchTerm })
    
    const filtered = vehicles.filter(vehicle => {
      const locationMatch = selectedLocation === 'All' || vehicle.location === selectedLocation
      const statusMatch = selectedStatus === 'All' || vehicle.status === selectedStatus
      const searchMatch = searchTerm === '' || 
        vehicle.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
        vehicle.type.toLowerCase().includes(searchTerm.toLowerCase())
      
      return locationMatch && statusMatch && searchMatch
    })
    
    console.log('Filtered vehicles:', filtered)
    return filtered
  }, [vehicles, selectedLocation, selectedStatus, searchTerm])

  // Convert vehicles to calendar events
  const calendarEvents = useMemo(() => {
    const events = filteredVehicles.map((vehicle): CalendarEvent => {
      const getStatusColor = () => {
        switch (vehicle.status) {
          case 'Completed': return { bg: 'bg-green-500', text: 'text-white' }
          case 'In Progress': return { bg: 'bg-blue-500', text: 'text-white' }
          case 'Pending': return { bg: 'bg-yellow-400', text: 'text-gray-900' }
          default: return { bg: 'bg-red-500', text: 'text-white' }
        }
      }

      const colors = getStatusColor()
      const [startTime, endTime] = vehicle.time_slot ? vehicle.time_slot.split('-') : ['08:00', '10:00']

      return {
        ...vehicle,
        displayTitle: `${vehicle.id} - ${vehicle.type}`,
        color: colors.bg,
        textColor: colors.text,
        startTime,
        endTime
      }
    })
    
    console.log('Calendar events generated:', events)
    return events
  }, [filteredVehicles])

  // Get events for a specific day and time slot
  const getEventsForSlot = useCallback((day: number, timeSlot: string) => {
    const events = calendarEvents.filter(event => 
      event.day === day && event.time_slot === timeSlot
    )
    
    if (events.length > 0) {
      console.log(`Found ${events.length} events for day ${day}, slot ${timeSlot}:`, events)
    }
    
    return events
  }, [calendarEvents])

  // Handle drag start
  const handleDragStart = useCallback((e: React.MouseEvent, vehicle: Vehicle) => {
    e.preventDefault()
    
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const offset = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    }

    setDragState({
      isDragging: true,
      draggedVehicle: vehicle,
      dragOffset: offset,
      dragPosition: { x: e.clientX, y: e.clientY },
      targetDay: null,
      targetTimeSlot: null
    })

    document.addEventListener('mousemove', handleDragMove)
    document.addEventListener('mouseup', handleDragEnd)
  }, [])

  // Handle drag move
  const handleDragMove = useCallback((e: MouseEvent) => {
    if (!dragState.isDragging) return

    setDragState(prev => ({
      ...prev,
      dragPosition: { x: e.clientX, y: e.clientY }
    }))

    // Find drop target
    const elements = document.elementsFromPoint(e.clientX, e.clientY)
    const dropTarget = elements.find(el => el.classList.contains('calendar-drop-zone'))
    
    if (dropTarget) {
      const day = parseInt(dropTarget.getAttribute('data-day') || '0')
      const timeSlot = dropTarget.getAttribute('data-time-slot')
      
      setDragState(prev => ({
        ...prev,
        targetDay: day,
        targetTimeSlot: timeSlot
      }))
    } else {
      setDragState(prev => ({
        ...prev,
        targetDay: null,
        targetTimeSlot: null
      }))
    }
  }, [dragState.isDragging])

  // Handle drag end
  const handleDragEnd = useCallback(async (e: MouseEvent) => {
    document.removeEventListener('mousemove', handleDragMove)
    document.removeEventListener('mouseup', handleDragEnd)

    if (!dragState.isDragging || !dragState.draggedVehicle) {
      setDragState({
        isDragging: false,
        draggedVehicle: null,
        dragOffset: { x: 0, y: 0 },
        dragPosition: { x: 0, y: 0 },
        targetDay: null,
        targetTimeSlot: null
      })
      return
    }

    // Handle drop
    if (dragState.targetDay && dragState.targetTimeSlot) {
      await handleReschedule(
        dragState.draggedVehicle.id,
        dragState.targetDay,
        dragState.targetTimeSlot
      )
    }

    setDragState({
      isDragging: false,
      draggedVehicle: null,
      dragOffset: { x: 0, y: 0 },
      dragPosition: { x: 0, y: 0 },
      targetDay: null,
      targetTimeSlot: null
    })
  }, [dragState])

  // Handle reschedule
  const handleReschedule = useCallback(async (vehicleId: string, newDay: number, newTimeSlot: string) => {
    try {
      const { error } = await supabase
        .from('vehicles')
        .update({
          day: newDay,
          time_slot: newTimeSlot,
          updated_at: new Date().toISOString()
        })
        .eq('id', vehicleId)

      if (error) throw error

      // Optimistic update
      const updatedVehicles = vehicles.map(v =>
        v.id === vehicleId
          ? { ...v, day: newDay, time_slot: newTimeSlot }
          : v
      )
      
      refetchVehicles(updatedVehicles, false)
      
      // Show success message
      console.log(`Vehicle ${vehicleId} rescheduled to Day ${newDay}, ${newTimeSlot}`)
    } catch (error) {
      console.error('Failed to reschedule vehicle:', error)
      refetchVehicles() // Revert on error
    }
  }, [vehicles, refetchVehicles])

  // Handle status update
  const handleStatusUpdate = useCallback(async (vehicleId: string, newStatus: Vehicle['status']) => {
    try {
      const { error } = await supabase
        .from('vehicles')
        .update({
          status: newStatus,
          updated_at: new Date().toISOString()
        })
        .eq('id', vehicleId)

      if (error) throw error

      refetchVehicles()
    } catch (error) {
      console.error('Failed to update vehicle status:', error)
    }
  }, [refetchVehicles])

  // Render calendar event
  const renderCalendarEvent = useCallback((event: CalendarEvent) => {
    const isDragged = dragState.draggedVehicle?.id === event.id

    return (
      <div
        key={event.id}
        className={`
          ${event.color} ${event.textColor} p-2 rounded-md text-xs font-medium mb-1 cursor-move
          transition-opacity duration-200 select-none
          ${isDragged ? 'opacity-50' : 'opacity-100'}
          hover:shadow-md transform hover:-translate-y-0.5
        `}
        onMouseDown={(e) => handleDragStart(e, event)}
        title={`${event.displayTitle} - ${event.status}`}
      >
        <div className="flex items-center justify-between">
          <span className="truncate">{event.id}</span>
          <div className="flex items-center space-x-1">
            {event.gps_required > 0 && <Navigation className="w-3 h-3" />}
            {event.fuel_sensors > 0 && <Fuel className="w-3 h-3" />}
          </div>
        </div>
        <div className="text-xs opacity-75 truncate">{event.type}</div>
        
        {/* Status update buttons */}
        <div className="flex items-center justify-between mt-1">
          <span className="text-xs opacity-75">{event.status}</span>
          <div className="flex space-x-1">
            {event.status !== 'Completed' && (
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  handleStatusUpdate(event.id, 'Completed')
                }}
                className="opacity-75 hover:opacity-100"
                title="Mark as Completed"
              >
                <CheckCircle2 className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }, [dragState, handleDragStart, handleStatusUpdate])

  // Navigation
  const goToPreviousWeek = () => setCurrentWeek(Math.max(0, currentWeek - 1))
  const goToNextWeek = () => setCurrentWeek(Math.min(totalWeeks - 1, currentWeek + 1))

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-8 h-8 animate-spin text-blue-600" />
        <span className="ml-2 text-gray-600">Loading calendar...</span>
      </div>
    )
  }

  return (
    <div className="space-y-6" ref={calendarRef}>
      {/* Header Controls */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-3">
              <Calendar className="w-6 h-6 text-blue-600" />
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Vehicle Installation Calendar</h2>
                <p className="text-sm text-gray-600">
                  Week {currentWeek + 1} of {totalWeeks} • {getCurrentWeekDays.length} days
                </p>
              </div>
            </div>
            
            <div className="flex items-center space-x-2">
              <button
                onClick={goToPreviousWeek}
                disabled={currentWeek === 0}
                className="p-2 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={goToNextWeek}
                disabled={currentWeek === totalWeeks - 1}
                className="p-2 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Filters */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search vehicles..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="All">All Locations</option>
              {locations.map(location => (
                <option key={location.name} value={location.name}>{location.name}</option>
              ))}
            </select>

            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
            </select>

            <button
              onClick={() => refetchVehicles()}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center space-x-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="grid grid-cols-8 border-b border-gray-200">
          {/* Time column header */}
          <div className="p-4 bg-gray-50 border-r border-gray-200 font-semibold text-gray-700">
            Time
          </div>
          
          {/* Day headers */}
          {getCurrentWeekDays.map(day => {
            const date = new Date(calculateDateForDay(projectStartDate, day))
            const dayName = date.toLocaleDateString('en-US', { weekday: 'short' })
            const dayNumber = date.getDate()
            const monthName = date.toLocaleDateString('en-US', { month: 'short' })
            
            return (
              <div key={day} className="p-4 bg-gray-50 text-center border-r border-gray-200">
                <div className="font-semibold text-gray-900">Day {day}</div>
                <div className="text-sm text-gray-600">{dayName}</div>
                <div className="text-xs text-gray-500">{monthName} {dayNumber}</div>
              </div>
            )
          })}
        </div>

        {/* Time slots */}
        {TIME_SLOTS.map(timeSlot => (
          <div key={timeSlot} className="grid grid-cols-8 border-b border-gray-200">
            {/* Time label */}
            <div className="p-4 bg-gray-50 border-r border-gray-200 text-sm font-medium text-gray-700">
              {timeSlot}
            </div>
            
            {/* Day cells */}
            {getCurrentWeekDays.map(day => {
              const events = getEventsForSlot(day, timeSlot)
              const isDropTarget = dragState.targetDay === day && dragState.targetTimeSlot === timeSlot
              
              return (
                <div
                  key={`${day}-${timeSlot}`}
                  className={`
                    calendar-drop-zone p-2 border-r border-gray-200 min-h-[80px] 
                    transition-colors duration-200
                    ${isDropTarget ? 'bg-blue-100 border-blue-300' : 'hover:bg-gray-50'}
                  `}
                  data-day={day}
                  data-time-slot={timeSlot}
                >
                  {events.map(event => renderCalendarEvent(event))}
                </div>
              )
            })}
          </div>
        ))}
      </div>

      {/* Drag preview */}
      {dragState.isDragging && dragState.draggedVehicle && (
        <div
          ref={dragRef}
          className="fixed pointer-events-none z-50 bg-blue-500 text-white p-2 rounded-md shadow-lg text-xs"
          style={{
            left: dragState.dragPosition.x - dragState.dragOffset.x,
            top: dragState.dragPosition.y - dragState.dragOffset.y,
          }}
        >
          <div className="font-medium">{dragState.draggedVehicle.id}</div>
          <div className="opacity-75">{dragState.draggedVehicle.type}</div>
        </div>
      )}

      {/* Status Legend */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <h3 className="text-sm font-semibold text-gray-900 mb-3">Legend</h3>
        <div className="flex items-center space-x-6 text-xs">
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 bg-green-500 rounded"></div>
            <span>Completed</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 bg-blue-500 rounded"></div>
            <span>In Progress</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 bg-yellow-400 rounded"></div>
            <span>Pending</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 bg-red-500 rounded"></div>
            <span>Blocked</span>
          </div>
          <div className="flex items-center space-x-2">
            <Navigation className="w-3 h-3 text-gray-600" />
            <span>GPS Required</span>
          </div>
          <div className="flex items-center space-x-2">
            <Fuel className="w-3 h-3 text-gray-600" />
            <span>Fuel Sensor</span>
          </div>
        </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Vehicles', value: filteredVehicles.length, color: 'bg-blue-500' },
          { label: 'Completed', value: filteredVehicles.filter(v => v.status === 'Completed').length, color: 'bg-green-500' },
          { label: 'In Progress', value: filteredVehicles.filter(v => v.status === 'In Progress').length, color: 'bg-blue-500' },
          { label: 'Pending', value: filteredVehicles.filter(v => v.status === 'Pending').length, color: 'bg-yellow-500' },
        ].map((stat, index) => (
          <div key={index} className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
            <div className={`w-8 h-8 ${stat.color} rounded-lg flex items-center justify-center mb-2`}>
              <span className="text-white text-sm font-bold">{stat.value}</span>
            </div>
            <div className="text-sm font-medium text-gray-900">{stat.label}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default EnhancedVehicleCalendar
