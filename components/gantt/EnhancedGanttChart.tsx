'use client'

import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react'
import { 
  Calendar, Clock, MapPin, Truck, Navigation, Fuel, CheckCircle2, AlertTriangle, 
  Activity, Target, RefreshCw, Filter, Search, ChevronLeft, ChevronRight,
  Users, Edit, Save, X, Move, RotateCcw, AlertCircle, Info, Plus, Trash2,
  ZoomIn, ZoomOut, Maximize2, Minimize2, BarChart3
} from 'lucide-react'
import { useVehiclesOptimized, useLocationsOptimized, useTasksOptimized, useTeamMembersOptimized } from '@/lib/hooks/useOptimizedSWR'
import { supabase } from '@/lib/supabase/client'
import { Vehicle, Task, Location, TeamMember } from '@/lib/supabase/types'
import { useProjectSettings } from '@/lib/hooks/useProjectSettings'
import { calculateDateForDay } from '@/lib/utils/projectUtils'

interface GanttTask {
  id: string
  name: string
  vehicleId?: string
  vehicleType?: string
  startDate: Date
  endDate: Date
  duration: number
  progress: number
  status: 'Pending' | 'In Progress' | 'Completed' | 'Blocked'
  priority: 'High' | 'Medium' | 'Low'
  assignedTo: string
  location?: string
  type: 'vehicle' | 'task'
  color: string
  textColor: string
  dependencies?: string[]
  resources?: { gps: number, fuel: number, tanks: number }
}

interface TimelineScale {
  unit: 'day' | 'week' | 'month'
  step: number
  format: string
}

const EnhancedGanttChart: React.FC = () => {
  const { data: vehicles = [], isLoading: vehiclesLoading } = useVehiclesOptimized()
  const { data: tasks = [], isLoading: tasksLoading } = useTasksOptimized()
  const { data: locations = [] } = useLocationsOptimized()
  const { data: teamMembers = [] } = useTeamMembersOptimized()
  const { projectSettings } = useProjectSettings()

  // Gantt state
  const [selectedLocation, setSelectedLocation] = useState<string>('All')
  const [selectedStatus, setSelectedStatus] = useState<string>('All')
  const [searchTerm, setSearchTerm] = useState('')
  const [timelineScale, setTimelineScale] = useState<TimelineScale>({
    unit: 'day',
    step: 1,
    format: 'MMM dd'
  })
  const [zoomLevel, setZoomLevel] = useState(1)
  const [showTasks, setShowTasks] = useState(true)
  const [showVehicles, setShowVehicles] = useState(true)
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set(['vehicles', 'tasks']))

  // Drag state for timeline manipulation
  const [dragState, setDragState] = useState({
    isDragging: false,
    draggedTask: null as GanttTask | null,
    initialX: 0,
    currentX: 0
  })

  const ganttRef = useRef<HTMLDivElement>(null)
  const timelineRef = useRef<HTMLDivElement>(null)

  // Project settings
  const projectStartDate = projectSettings?.project_start_date || new Date().toISOString().split('T')[0]
  const projectStart = new Date(projectStartDate)
  const projectEnd = new Date(projectStart.getTime() + (21 * 24 * 60 * 60 * 1000)) // 21 days

  const isLoading = vehiclesLoading || tasksLoading

  // Convert vehicles and tasks to Gantt tasks
  const ganttTasks = useMemo(() => {
    const allTasks: GanttTask[] = []

    // Convert vehicles to gantt tasks
    if (showVehicles) {
      vehicles.forEach(vehicle => {
        const startDate = new Date(calculateDateForDay(projectStartDate, vehicle.day))
        const endDate = new Date(startDate.getTime() + (2 * 60 * 60 * 1000)) // 2 hour duration
        
        const getStatusColor = () => {
          switch (vehicle.status) {
            case 'Completed': return { bg: '#10B981', text: '#FFFFFF' }
            case 'In Progress': return { bg: '#3B82F6', text: '#FFFFFF' }
            case 'Pending': return { bg: '#F59E0B', text: '#1F2937' }
            default: return { bg: '#EF4444', text: '#FFFFFF' }
          }
        }

        const colors = getStatusColor()

        allTasks.push({
          id: `vehicle-${vehicle.id}`,
          name: `${vehicle.id} Installation`,
          vehicleId: vehicle.id,
          vehicleType: vehicle.type,
          startDate,
          endDate,
          duration: 2,
          progress: vehicle.status === 'Completed' ? 100 : vehicle.status === 'In Progress' ? 50 : 0,
          status: vehicle.status,
          priority: 'High', // Vehicle installations are high priority
          assignedTo: 'Installation Team',
          location: vehicle.location,
          type: 'vehicle',
          color: colors.bg,
          textColor: colors.text,
          resources: {
            gps: vehicle.gps_required,
            fuel: vehicle.fuel_sensors,
            tanks: vehicle.fuel_tanks
          }
        })
      })
    }

    // Convert tasks to gantt tasks
    if (showTasks) {
      tasks.forEach(task => {
        const startDate = task.start_date ? new Date(task.start_date) : new Date(projectStart)
        let endDate = task.end_date ? new Date(task.end_date) : new Date(startDate)
        
        // If no end date, calculate based on estimated duration
        if (!task.end_date && task.estimated_duration) {
          endDate = new Date(startDate.getTime() + (task.estimated_duration * 60 * 1000))
        }
        
        // If still same as start date, add default duration
        if (endDate.getTime() === startDate.getTime()) {
          endDate = new Date(startDate.getTime() + (60 * 60 * 1000)) // 1 hour default
        }

        const getTaskColor = () => {
          switch (task.priority) {
            case 'High': return { bg: '#DC2626', text: '#FFFFFF' }
            case 'Medium': return { bg: '#D97706', text: '#FFFFFF' }
            case 'Low': return { bg: '#059669', text: '#FFFFFF' }
            default: return { bg: '#6B7280', text: '#FFFFFF' }
          }
        }

        const colors = getTaskColor()
        const duration = Math.max(1, (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60)) // hours

        allTasks.push({
          id: task.id,
          name: task.name,
          vehicleId: task.vehicle_id,
          startDate,
          endDate,
          duration,
          progress: task.status === 'Completed' ? 100 : task.status === 'In Progress' ? 60 : task.status === 'Blocked' ? 0 : 20,
          status: task.status,
          priority: task.priority,
          assignedTo: task.assigned_to,
          type: 'task',
          color: colors.bg,
          textColor: colors.text
        })
      })
    }

    return allTasks
  }, [vehicles, tasks, showVehicles, showTasks, projectStartDate])

  // Filter tasks based on current filters
  const filteredTasks = useMemo(() => {
    return ganttTasks.filter(task => {
      const locationMatch = selectedLocation === 'All' || task.location === selectedLocation
      const statusMatch = selectedStatus === 'All' || task.status === selectedStatus
      const searchMatch = searchTerm === '' || 
        task.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        task.vehicleId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        task.assignedTo.toLowerCase().includes(searchTerm.toLowerCase())
      
      return locationMatch && statusMatch && searchMatch
    })
  }, [ganttTasks, selectedLocation, selectedStatus, searchTerm])

  // Group tasks by type and vehicle
  const groupedTasks = useMemo(() => {
    const groups: { [key: string]: { name: string, tasks: GanttTask[], color: string } } = {}

    // Group by location and type
    filteredTasks.forEach(task => {
      const groupKey = task.type === 'vehicle' 
        ? `vehicles-${task.location || 'Unknown'}` 
        : `tasks-${task.vehicleId || 'general'}`
      
      const groupName = task.type === 'vehicle'
        ? `${task.location || 'Unknown'} - Vehicle Installations`
        : `${task.vehicleId || 'General'} - Tasks`
      
      if (!groups[groupKey]) {
        groups[groupKey] = {
          name: groupName,
          tasks: [],
          color: task.type === 'vehicle' ? '#3B82F6' : '#8B5CF6'
        }
      }
      
      groups[groupKey].tasks.push(task)
    })

    // Sort tasks within groups by start date
    Object.values(groups).forEach(group => {
      group.tasks.sort((a, b) => a.startDate.getTime() - b.startDate.getTime())
    })

    return groups
  }, [filteredTasks])

  // Generate timeline dates
  const timelineDates = useMemo(() => {
    const dates = []
    const current = new Date(projectStart)
    const cellWidth = 60 * zoomLevel // Base width per day
    
    while (current <= projectEnd) {
      dates.push({
        date: new Date(current),
        label: current.toLocaleDateString('en-US', { 
          month: 'short', 
          day: 'numeric',
          ...(timelineScale.unit === 'week' && { weekday: 'short' })
        }),
        cellWidth
      })
      
      current.setDate(current.getDate() + timelineScale.step)
    }
    
    return dates
  }, [projectStart, projectEnd, timelineScale, zoomLevel])

  // Calculate task position and width
  const getTaskDimensions = useCallback((task: GanttTask) => {
    const startOffset = (task.startDate.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24)
    const duration = (task.endDate.getTime() - task.startDate.getTime()) / (1000 * 60 * 60 * 24)
    
    const left = startOffset * (60 * zoomLevel)
    const width = Math.max(duration * (60 * zoomLevel), 40) // Minimum 40px width
    
    return { left, width }
  }, [projectStart, zoomLevel])

  // Handle task drag
  const handleTaskDrag = useCallback((task: GanttTask, newStartDate: Date) => {
    const duration = task.endDate.getTime() - task.startDate.getTime()
    const newEndDate = new Date(newStartDate.getTime() + duration)
    
    // Update task in database
    if (task.type === 'task') {
      supabase.from('tasks').update({
        start_date: newStartDate.toISOString(),
        end_date: newEndDate.toISOString()
      }).eq('id', task.id)
    } else if (task.type === 'vehicle') {
      const dayNumber = Math.ceil((newStartDate.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24))
      supabase.from('vehicles').update({
        day: Math.max(1, dayNumber)
      }).eq('id', task.vehicleId)
    }
  }, [projectStart])

  // Render task bar
  const renderTaskBar = useCallback((task: GanttTask, groupIndex: number, taskIndex: number) => {
    const { left, width } = getTaskDimensions(task)
    const top = 60 + (groupIndex * 120) + (taskIndex * 32) + 30 // Account for group headers
    
    return (
      <div
        key={task.id}
        className="absolute flex items-center group cursor-pointer"
        style={{ 
          left: `${left}px`, 
          top: `${top}px`, 
          width: `${width}px`, 
          height: '28px',
          backgroundColor: task.color,
          borderRadius: '4px',
          border: '1px solid rgba(0,0,0,0.1)'
        }}
        title={`${task.name} (${task.assignedTo})`}
      >
        {/* Progress bar */}
        <div 
          className="absolute top-0 left-0 h-full opacity-20 bg-black rounded-l"
          style={{ width: `${task.progress}%` }}
        />
        
        {/* Task content */}
        <div className="flex items-center px-2 text-xs font-medium truncate" style={{ color: task.textColor }}>
          <div className="flex items-center space-x-1">
            {task.type === 'vehicle' ? <Truck className="w-3 h-3" /> : <Target className="w-3 h-3" />}
            <span className="truncate">{task.name}</span>
          </div>
        </div>

        {/* Status indicator */}
        <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full border-2 border-white"
          style={{ 
            backgroundColor: task.status === 'Completed' ? '#10B981' : 
                           task.status === 'In Progress' ? '#3B82F6' : 
                           task.status === 'Blocked' ? '#EF4444' : '#F59E0B'
          }}
        />

        {/* Hover tooltip */}
        <div className="absolute bottom-full left-0 mb-2 px-2 py-1 bg-gray-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10">
          <div className="font-medium">{task.name}</div>
          <div>Status: {task.status}</div>
          <div>Progress: {task.progress}%</div>
          <div>Assigned: {task.assignedTo}</div>
          {task.resources && (
            <div>Resources: GPS:{task.resources.gps} Fuel:{task.resources.fuel}</div>
          )}
        </div>
      </div>
    )
  }, [getTaskDimensions])

  // Toggle group expansion
  const toggleGroup = useCallback((groupKey: string) => {
    const newExpanded = new Set(expandedGroups)
    if (expandedGroups.has(groupKey)) {
      newExpanded.delete(groupKey)
    } else {
      newExpanded.add(groupKey)
    }
    setExpandedGroups(newExpanded)
  }, [expandedGroups])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-8 h-8 animate-spin text-blue-600" />
        <span className="ml-2 text-gray-600">Loading Gantt chart...</span>
      </div>
    )
  }

  const totalTimelineWidth = timelineDates.length * (60 * zoomLevel)

  return (
    <div className="space-y-6" ref={ganttRef}>
      {/* Header Controls */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-3">
              <BarChart3 className="w-6 h-6 text-purple-600" />
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Project Gantt Chart</h2>
                <p className="text-sm text-gray-600">
                  Visual timeline for vehicle installations and tasks
                </p>
              </div>
            </div>
            
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setZoomLevel(Math.max(0.5, zoomLevel - 0.25))}
                className="p-2 border border-gray-300 rounded-md hover:bg-gray-50"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                onClick={() => setZoomLevel(Math.min(3, zoomLevel + 0.25))}
                className="p-2 border border-gray-300 rounded-md hover:bg-gray-50"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <span className="text-sm text-gray-600 px-2">{Math.round(zoomLevel * 100)}%</span>
            </div>
          </div>

          {/* Filters and Controls */}
          <div className="grid grid-cols-1 md:grid-cols-6 gap-4 mb-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search tasks..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              />
            </div>

            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
            >
              <option value="All">All Locations</option>
              {locations.map(location => (
                <option key={location.name} value={location.name}>{location.name}</option>
              ))}
            </select>

            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
            >
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
              <option value="Blocked">Blocked</option>
            </select>

            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="showVehicles"
                checked={showVehicles}
                onChange={(e) => setShowVehicles(e.target.checked)}
                className="rounded border-gray-300 text-purple-600"
              />
              <label htmlFor="showVehicles" className="text-sm text-gray-700">Vehicles</label>
            </div>

            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="showTasks"
                checked={showTasks}
                onChange={(e) => setShowTasks(e.target.checked)}
                className="rounded border-gray-300 text-purple-600"
              />
              <label htmlFor="showTasks" className="text-sm text-gray-700">Tasks</label>
            </div>

            <button
              onClick={() => {
                // Refresh data
                window.location.reload()
              }}
              className="px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 flex items-center space-x-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {/* Gantt Chart */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        {/* Timeline Header */}
        <div className="border-b border-gray-200">
          <div className="flex">
            {/* Left panel for task names */}
            <div className="w-80 bg-gray-50 border-r border-gray-200 p-4">
              <div className="font-semibold text-gray-700">Tasks</div>
            </div>
            
            {/* Timeline dates */}
            <div className="flex-1 overflow-x-auto" ref={timelineRef}>
              <div className="flex bg-gray-50 border-r border-gray-200" style={{ width: `${totalTimelineWidth}px` }}>
                {timelineDates.map((date, index) => (
                  <div 
                    key={index}
                    className="border-r border-gray-200 p-2 text-center text-xs font-medium text-gray-700"
                    style={{ minWidth: `${date.cellWidth}px` }}
                  >
                    <div>{date.label}</div>
                    <div className="text-xs text-gray-500">
                      {date.date.toLocaleDateString('en-US', { weekday: 'short' })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Gantt Content */}
        <div className="relative overflow-x-auto" style={{ minHeight: '400px' }}>
          <div className="flex">
            {/* Left panel for task list */}
            <div className="w-80 bg-gray-50 border-r border-gray-200">
              {Object.entries(groupedTasks).map(([groupKey, group], groupIndex) => (
                <div key={groupKey} className="border-b border-gray-200">
                  <div 
                    className="p-3 bg-gray-100 cursor-pointer hover:bg-gray-200 flex items-center justify-between"
                    onClick={() => toggleGroup(groupKey)}
                  >
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded" style={{ backgroundColor: group.color }}></div>
                      <span className="font-medium text-gray-900">{group.name}</span>
                      <span className="text-xs text-gray-600">({group.tasks.length})</span>
                    </div>
                    <ChevronRight 
                      className={`w-4 h-4 transition-transform ${
                        expandedGroups.has(groupKey) ? 'rotate-90' : ''
                      }`} 
                    />
                  </div>
                  
                  {expandedGroups.has(groupKey) && (
                    <div>
                      {group.tasks.map((task, taskIndex) => (
                        <div key={task.id} className="p-2 pl-6 border-b border-gray-100 hover:bg-gray-50">
                          <div className="flex items-center space-x-2">
                            {task.type === 'vehicle' ? <Truck className="w-4 h-4" /> : <Target className="w-4 h-4" />}
                            <div className="flex-1">
                              <div className="text-sm font-medium text-gray-900 truncate">{task.name}</div>
                              <div className="text-xs text-gray-600">{task.assignedTo}</div>
                            </div>
                            <div className="text-xs text-gray-500">{task.progress}%</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Timeline area */}
            <div className="flex-1 relative bg-white" style={{ width: `${totalTimelineWidth}px`, minHeight: '400px' }}>
              {/* Grid lines */}
              {timelineDates.map((date, index) => (
                <div
                  key={index}
                  className="absolute top-0 border-r border-gray-100 opacity-50"
                  style={{ 
                    left: `${index * (60 * zoomLevel)}px`,
                    height: '100%',
                    width: '1px'
                  }}
                />
              ))}

              {/* Render task bars */}
              {Object.entries(groupedTasks).map(([groupKey, group], groupIndex) => {
                if (!expandedGroups.has(groupKey)) return null
                
                return group.tasks.map((task, taskIndex) => 
                  renderTaskBar(task, groupIndex, taskIndex)
                )
              })}

              {/* Current date indicator */}
              <div
                className="absolute top-0 bg-red-500 opacity-50 z-10"
                style={{
                  left: `${((new Date().getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24)) * (60 * zoomLevel)}px`,
                  width: '2px',
                  height: '100%'
                }}
                title="Today"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { 
            label: 'Total Items', 
            value: filteredTasks.length, 
            color: 'bg-purple-500',
            icon: BarChart3
          },
          { 
            label: 'Completed', 
            value: filteredTasks.filter(t => t.status === 'Completed').length, 
            color: 'bg-green-500',
            icon: CheckCircle2
          },
          { 
            label: 'In Progress', 
            value: filteredTasks.filter(t => t.status === 'In Progress').length, 
            color: 'bg-blue-500',
            icon: Activity
          },
          { 
            label: 'Behind Schedule', 
            value: filteredTasks.filter(t => t.endDate < new Date() && t.status !== 'Completed').length, 
            color: 'bg-red-500',
            icon: AlertTriangle
          },
        ].map((stat, index) => {
          const Icon = stat.icon
          return (
            <div key={index} className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
              <div className={`w-10 h-10 ${stat.color} rounded-lg flex items-center justify-center mb-3`}>
                <Icon className="w-5 h-5 text-white" />
              </div>
              <div className="text-2xl font-bold text-gray-900">{stat.value}</div>
              <div className="text-sm text-gray-600">{stat.label}</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default EnhancedGanttChart
