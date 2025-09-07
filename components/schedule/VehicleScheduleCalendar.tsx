'use client';

import React, { useState, memo, useMemo, useCallback } from 'react';
import { 
  Calendar, Clock, MapPin, Truck, Navigation, Fuel, CheckCircle2, AlertTriangle, 
  Activity, Target, RefreshCw, Filter, Search, ChevronLeft, ChevronRight,
  Users, Edit, Save, X, Move, RotateCcw, AlertCircle, Info, Settings, ChevronDown
} from 'lucide-react';
import { useVehicles, useLocations, useTeamMembers } from '@/lib/hooks/useUnifiedData';
import { supabase } from '@/lib/supabase/client';
import { db } from '@/lib/supabase/database';
import { Vehicle } from '@/lib/supabase/types';
import { useProjectSettings } from '@/lib/hooks/useProjectSettings';
import { calculateDateForDay } from '@/lib/utils/projectUtils';

interface VehicleScheduleCalendarProps {
  className?: string;
}

interface RescheduleModalProps {
  isOpen: boolean;
  vehicle: Vehicle | null;
  onClose: () => void;
  onConfirm: (vehicleId: string, newDay: number, newTimeSlot: string) => Promise<void>;
  availableDays: number[];
  currentDay: number;
  currentTimeSlot: string;
  availableTimeSlots: string[];
}

const timeSlots = [
  '8:30-11:30 AM', '1:30-5:30 PM'
];

const RescheduleModal: React.FC<RescheduleModalProps> = memo(({ 
  isOpen, vehicle, onClose, onConfirm, availableDays, currentDay, currentTimeSlot, availableTimeSlots 
}) => {
  const [selectedDay, setSelectedDay] = useState(currentDay);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState(currentTimeSlot);
  const [isLoading, setIsLoading] = useState(false);
  const { projectSettings } = useProjectSettings();

  const handleConfirm = async () => {
    if (!vehicle || (selectedDay === currentDay && selectedTimeSlot === currentTimeSlot)) {
      return;
    }

    setIsLoading(true);
    try {
      await onConfirm(vehicle.id, selectedDay, selectedTimeSlot);
      onClose();
    } catch (error) {
      console.error('Failed to reschedule:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen || !vehicle) return null;

  const projectStartDate = projectSettings?.project_start_date || new Date().toISOString().split('T')[0];
  const newInstallationDate = calculateDateForDay(projectStartDate, selectedDay);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">
            Reschedule Installation
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div className="bg-blue-50 p-3 rounded-lg">
            <div className="flex items-start space-x-3">
              <Info className="w-5 h-5 text-blue-600 mt-0.5" />
              <div>
                <h4 className="font-medium text-blue-900">Vehicle: {vehicle.id}</h4>
                <p className="text-sm text-blue-700">{vehicle.type} • {vehicle.location}</p>
                <p className="text-xs text-blue-600 mt-1">
                  Current: Day {currentDay} • {currentTimeSlot}
                </p>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Select New Day
            </label>
            <select
              value={selectedDay}
              onChange={(e) => setSelectedDay(Number(e.target.value))}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {availableDays.map(day => (
                <option key={day} value={day}>
                  Day {day} ({new Date(calculateDateForDay(projectStartDate, day)).toLocaleDateString()})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Select New Time Slot
            </label>
            <div className="grid grid-cols-2 gap-2">
              {availableTimeSlots.map(slot => (
                <button
                  key={slot}
                  onClick={() => setSelectedTimeSlot(slot)}
                  className={`px-3 py-2 text-sm rounded-md border transition-colors ${
                    selectedTimeSlot === slot
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-gray-700 border-gray-300 hover:border-blue-300'
                  }`}
                >
                  {slot}
                </button>
              ))}
            </div>
          </div>

          {selectedDay !== currentDay || selectedTimeSlot !== currentTimeSlot ? (
            <div className="bg-green-50 p-3 rounded-lg">
              <div className="flex items-start space-x-3">
                <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5" />
                <div>
                  <p className="font-medium text-green-900">New Schedule</p>
                  <p className="text-sm text-green-700">
                    Day {selectedDay} • {selectedTimeSlot}
                  </p>
                  <p className="text-xs text-green-600">
                    {new Date(newInstallationDate).toLocaleDateString()} • {selectedTimeSlot}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-sm text-gray-600">
                Select a different day or time slot to reschedule
              </p>
            </div>
          )}
        </div>

        <div className="flex justify-end space-x-3 mt-6">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={isLoading || (selectedDay === currentDay && selectedTimeSlot === currentTimeSlot)}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
          >
            {isLoading && <RefreshCw className="w-4 h-4 animate-spin" />}
            <span>Reschedule</span>
          </button>
        </div>
      </div>
    </div>
  );
});

const VehicleScheduleCalendar: React.FC<VehicleScheduleCalendarProps> = memo(({ className }) => {
  const { data: vehicles = [], isLoading: vehiclesLoading, mutate: refetchVehicles } = useVehicles();
  const { data: locations = [] } = useLocations();
  const { data: teamMembers = [] } = useTeamMembers();
  const { projectSettings } = useProjectSettings();
  
  // State for rescheduling
  const [rescheduleModal, setRescheduleModal] = useState({
    isOpen: false,
    vehicle: null as Vehicle | null,
  });
  
  // Filters
  const [selectedLocation, setSelectedLocation] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [currentWeek, setCurrentWeek] = useState(0);

  // Get current project start date
  const projectStartDate = projectSettings?.project_start_date || new Date().toISOString().split('T')[0];
  
  // Calculate days and weeks
  const totalDays = 14; // 2-week project
  const daysPerWeek = 7;
  const totalWeeks = Math.ceil(totalDays / daysPerWeek);
  
  const getCurrentWeekDays = useMemo(() => {
    const start = currentWeek * daysPerWeek + 1;
    const end = Math.min(start + daysPerWeek - 1, totalDays);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [currentWeek, totalDays, daysPerWeek]);

  // Calculate schedule statistics like in the original
  const getScheduleStats = useMemo(() => {
    const total = vehicles.length;
    const completed = vehicles.filter(v => v.status === 'Completed').length;
    const inProgress = vehicles.filter(v => v.status === 'In Progress').length;
    const pending = vehicles.filter(v => v.status === 'Pending').length;
    
    return { total, completed, inProgress, pending };
  }, [vehicles]);

  // Group vehicles by day and time slot
  const getVehiclesByDayAndTime = useMemo(() => {
    const filtered = vehicles.filter(vehicle => {
      const locationMatch = selectedLocation === 'All' || vehicle.location === selectedLocation;
      const statusMatch = selectedStatus === 'All' || vehicle.status === selectedStatus;
      const searchMatch = searchTerm === '' || 
        vehicle.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
        vehicle.type.toLowerCase().includes(searchTerm.toLowerCase()) ||
        vehicle.location.toLowerCase().includes(searchTerm.toLowerCase());
      
      return locationMatch && statusMatch && searchMatch;
    });

    const grouped: Record<number, Record<string, Vehicle[]>> = {};
    
    filtered.forEach(vehicle => {
      if (!grouped[vehicle.day]) {
        grouped[vehicle.day] = {};
      }
      if (!grouped[vehicle.day][vehicle.time_slot]) {
        grouped[vehicle.day][vehicle.time_slot] = [];
      }
      grouped[vehicle.day][vehicle.time_slot].push(vehicle);
    });

    return grouped;
  }, [vehicles, selectedLocation, selectedStatus, searchTerm]);

  // Available days for rescheduling (all project days)
  const availableDays = useMemo(() => 
    Array.from({ length: totalDays }, (_, i) => i + 1),
    [totalDays]
  );

  // Reschedule functionality
  const handleRescheduleClick = useCallback((vehicle: Vehicle) => {
    setRescheduleModal({
      isOpen: true,
      vehicle,
    });
  }, []);

  const handleRescheduleConfirm = useCallback(async (vehicleId: string, newDay: number, newTimeSlot: string) => {
    try {
      const { error } = await db.vehicles.update(vehicleId, {
        day: newDay,
        time_slot: newTimeSlot,
        updated_at: new Date().toISOString()
      });

      if (error) throw error;
      
      // Refetch vehicles to update the calendar
      await refetchVehicles();
    } catch (error) {
      console.error('Failed to reschedule vehicle:', error);
      throw error;
    }
  }, [refetchVehicles]);

  const handleStatusUpdate = useCallback(async (vehicleId: string, status: Vehicle['status']) => {
    try {
      const { error } = await db.vehicles.update(vehicleId, {
        status, 
        updated_at: new Date().toISOString() 
      });

      if (error) throw error;
      await refetchVehicles();
    } catch (error) {
      console.error('Failed to update vehicle status:', error);
    }
  }, [refetchVehicles]);


  // Utility functions
  const getStatusIcon = useCallback((status: string) => {
    switch (status) {
      case 'Completed':
        return <CheckCircle2 className="w-4 h-4 text-green-600" />;
      case 'In Progress':
        return <Activity className="w-4 h-4 text-blue-600" />;
      case 'Pending':
        return <Clock className="w-4 h-4 text-gray-500" />;
      default:
        return <AlertTriangle className="w-4 h-4 text-red-600" />;
    }
  }, []);

  const getStatusColor = useCallback((status: string) => {
    switch (status) {
      case 'Completed':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'In Progress':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'Pending':
        return 'bg-gray-100 text-gray-800 border-gray-200';
      default:
        return 'bg-red-100 text-red-800 border-red-200';
    }
  }, []);

  // Get unique time slots from actual data
  const actualTimeSlots = Array.from(new Set(vehicles.map(v => v.time_slot))).filter(Boolean).sort();
  

  if (vehiclesLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-4">
        <RefreshCw className="w-8 h-8 animate-spin text-blue-600" />
        <p className="text-gray-600">Loading installation schedule data...</p>
      </div>
    );
  }

  // Show debug info if no vehicles
  if (vehicles.length === 0) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Installation Schedule Calendar</h2>
            <p className="text-gray-600">No vehicle data found in database</p>
          </div>
          <button
            onClick={() => refetchVehicles()}
            className="btn-primary flex items-center space-x-2"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Refresh Data</span>
          </button>
        </div>
        
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
          <div className="flex items-center space-x-3 mb-4">
            <AlertTriangle className="w-6 h-6 text-yellow-600" />
            <h3 className="text-lg font-semibold text-yellow-900">No Installation Data</h3>
          </div>
          <div className="space-y-2 text-sm text-yellow-800">
            <p>No vehicle installation data found in the database.</p>
            <div className="mt-4 p-3 bg-white rounded border border-yellow-300">
              <p className="font-medium text-yellow-900 mb-2">To populate with data:</p>
              <ol className="list-decimal pl-5 space-y-1 text-yellow-800">
                <li>Go to <strong>Data Management</strong> page</li>
                <li>Use the <strong>Vehicle Data Manager</strong> to add vehicles</li>
                <li>Make sure vehicles have proper day and time_slot values</li>
              </ol>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`space-y-8 ${className}`}>
      {/* Enhanced Header with Gradient */}
      <div className="relative overflow-hidden bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-800 rounded-2xl shadow-xl">
        <div className="absolute inset-0 bg-black opacity-10"></div>
        <div className="relative px-8 py-10">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center space-x-4 mb-4">
                <div className="w-12 h-12 bg-white bg-opacity-20 rounded-xl flex items-center justify-center backdrop-blur-sm">
                  <Calendar className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h1 className="text-3xl font-bold text-white mb-2">Installation Schedule Calendar</h1>
                  <p className="text-blue-100 text-lg">Manage vehicle installation schedules with intuitive drag-and-drop rescheduling</p>
                </div>
              </div>
              {/* Quick Stats */}
              <div className="flex items-center space-x-8 mt-6">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-white bg-opacity-20 rounded-lg flex items-center justify-center">
                    <Truck className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-white">{getScheduleStats.total}</div>
                    <div className="text-xs text-blue-100">Total Vehicles</div>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-green-500 bg-opacity-80 rounded-lg flex items-center justify-center">
                    <CheckCircle2 className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-white">{getScheduleStats.completed}</div>
                    <div className="text-xs text-blue-100">Completed</div>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-blue-500 bg-opacity-80 rounded-lg flex items-center justify-center">
                    <Activity className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-white">{getScheduleStats.inProgress}</div>
                    <div className="text-xs text-blue-100">In Progress</div>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-yellow-500 bg-opacity-80 rounded-lg flex items-center justify-center">
                    <Clock className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-white">{getScheduleStats.pending}</div>
                    <div className="text-xs text-blue-100">Pending</div>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <button
                onClick={() => refetchVehicles()}
                className="bg-white bg-opacity-20 backdrop-blur-sm text-white px-6 py-3 rounded-xl font-medium hover:bg-opacity-30 transition-all duration-200 flex items-center space-x-2 shadow-lg"
              >
                <RefreshCw className="w-5 h-5" />
                <span>Refresh Data</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Enhanced Filters */}
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
        <div className="bg-gradient-to-r from-gray-50 to-gray-100 px-6 py-4 border-b border-gray-200">
          <div className="flex items-center space-x-2">
            <Filter className="w-5 h-5 text-gray-600" />
            <h3 className="text-lg font-semibold text-gray-900">Filter & Search</h3>
          </div>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-700">Search Vehicles</label>
              <div className="relative">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by ID, type, or location..."
                  className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                />
              </div>
            </div>
            
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-700">Location</label>
              <div className="relative">
                <MapPin className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <select
                  value={selectedLocation}
                  onChange={(e) => setSelectedLocation(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors appearance-none bg-white"
                >
                  <option value="All">All Locations</option>
                  {locations.map(location => (
                    <option key={location.name} value={location.name}>{location.name}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5 pointer-events-none" />
              </div>
            </div>
            
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-700">Status</label>
              <div className="relative">
                <Activity className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors appearance-none bg-white"
                >
                  <option value="All">All Statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                </select>
                <ChevronDown className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5 pointer-events-none" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Enhanced Week Navigation */}
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
        <div className="bg-gradient-to-r from-indigo-50 to-blue-50 px-8 py-6">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setCurrentWeek(Math.max(0, currentWeek - 1))}
              disabled={currentWeek === 0}
              className="flex items-center space-x-3 px-6 py-3 bg-white rounded-xl shadow-md text-gray-700 hover:text-indigo-600 hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-md transition-all duration-200"
            >
              <ChevronLeft className="w-5 h-5" />
              <span className="font-medium">Previous Week</span>
            </button>
            
            <div className="text-center px-8">
              <div className="flex items-center space-x-4 mb-2">
                <div className="w-3 h-3 bg-indigo-500 rounded-full"></div>
                <h3 className="text-2xl font-bold text-gray-900">
                  Week {currentWeek + 1} of {totalWeeks}
                </h3>
                <div className="w-3 h-3 bg-indigo-500 rounded-full"></div>
              </div>
              <div className="flex items-center justify-center space-x-4">
                <div className="bg-white px-4 py-2 rounded-lg shadow-sm">
                  <p className="text-sm font-medium text-gray-600">
                    Days {getCurrentWeekDays[0]} - {getCurrentWeekDays[getCurrentWeekDays.length - 1]}
                  </p>
                </div>
                <div className="bg-white px-4 py-2 rounded-lg shadow-sm">
                  <p className="text-sm font-medium text-indigo-600">
                    {Object.keys(getVehiclesByDayAndTime).filter(day => getCurrentWeekDays.includes(Number(day))).length} Days Active
                  </p>
                </div>
              </div>
            </div>
            
            <button
              onClick={() => setCurrentWeek(Math.min(totalWeeks - 1, currentWeek + 1))}
              disabled={currentWeek >= totalWeeks - 1}
              className="flex items-center space-x-3 px-6 py-3 bg-white rounded-xl shadow-md text-gray-700 hover:text-indigo-600 hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-md transition-all duration-200"
            >
              <span className="font-medium">Next Week</span>
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Enhanced Calendar Grid */}
      <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
        {/* Calendar Header */}
        <div className="grid grid-cols-8 bg-gradient-to-r from-slate-50 via-gray-50 to-slate-50 border-b border-gray-200">
          <div className="p-5 border-r border-gray-200">
            <div className="flex items-center space-x-2">
              <Clock className="w-5 h-5 text-gray-600" />
              <span className="font-bold text-gray-900">Time Slot</span>
            </div>
          </div>
          {getCurrentWeekDays.map(day => {
            const dayDate = new Date(calculateDateForDay(projectStartDate, day));
            const hasVehicles = getVehiclesByDayAndTime[day];
            return (
              <div key={day} className={`p-5 border-r border-gray-200 last:border-r-0 text-center transition-all duration-200 ${hasVehicles ? 'bg-blue-50 border-blue-100' : ''}`}>
                <div className="flex flex-col items-center space-y-2">
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg ${
                    hasVehicles 
                      ? 'bg-blue-500 text-white shadow-lg' 
                      : 'bg-gray-200 text-gray-600'
                  }`}>
                    {day}
                  </div>
                  <div>
                    <div className="font-semibold text-gray-900">{dayDate.toLocaleDateString('en-US', { weekday: 'short' })}</div>
                    <div className="text-xs text-gray-600 font-medium">
                      {dayDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Calendar Rows */}
        {actualTimeSlots.map((timeSlot, index) => (
          <div key={timeSlot} className={`grid grid-cols-8 border-t border-gray-200 ${index % 2 === 0 ? 'bg-gray-50' : 'bg-white'}`}>
            <div className="p-5 border-r border-gray-200 bg-gradient-to-r from-slate-100 to-gray-100">
              <div className="flex items-center space-x-3">
                <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                <div>
                  <div className="font-bold text-gray-900">{timeSlot}</div>
                  <div className="text-xs text-gray-600 mt-1">
                    {getVehiclesByDayAndTime && Object.keys(getVehiclesByDayAndTime).reduce((count, day) => {
                      return count + (getVehiclesByDayAndTime[parseInt(day)]?.[timeSlot]?.length || 0);
                    }, 0)} vehicles
                  </div>
                </div>
              </div>
            </div>
            {getCurrentWeekDays.map(day => (
              <div key={`${day}-${timeSlot}`} className="p-3 border-r border-gray-200 last:border-r-0 min-h-[140px] relative">
                <div className="space-y-2">
                  {getVehiclesByDayAndTime[day]?.[timeSlot]?.map(vehicle => (
                    <div
                      key={vehicle.id}
                      className={`relative p-4 rounded-xl border-2 text-sm ${getStatusColor(vehicle.status)} cursor-pointer hover:shadow-lg hover:scale-105 transition-all duration-200 group`}
                      onClick={() => handleRescheduleClick(vehicle)}
                    >
                      {/* Status indicator dot */}
                      <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full flex items-center justify-center shadow-lg">
                        {getStatusIcon(vehicle.status)}
                      </div>
                      
                      <div className="space-y-3">
                        {/* Vehicle Header */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <Truck className="w-4 h-4" />
                            <span className="font-bold">{vehicle.id}</span>
                          </div>
                        </div>
                        
                        {/* Vehicle Info */}
                        <div className="space-y-2 text-xs opacity-90">
                          <div className="font-medium truncate">{vehicle.type}</div>
                          <div className="flex items-center space-x-2">
                            <MapPin className="w-3 h-3 flex-shrink-0" />
                            <span className="truncate">{vehicle.location}</span>
                          </div>
                          
                          {/* Requirements */}
                          <div className="flex items-center justify-between pt-2 border-t border-current border-opacity-20">
                            <div className="flex items-center space-x-1">
                              <Navigation className="w-3 h-3" />
                              <span className="font-medium">{vehicle.gps_required}</span>
                            </div>
                            <div className="flex items-center space-x-1">
                              <Fuel className="w-3 h-3" />
                              <span className="font-medium">{vehicle.fuel_sensors}</span>
                            </div>
                          </div>
                        </div>
                        
                        {/* Action Buttons */}
                        <div className="flex items-center justify-between pt-2 border-t border-current border-opacity-20">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRescheduleClick(vehicle);
                            }}
                            className="flex items-center space-x-1 text-xs hover:underline font-medium transition-all duration-200 hover:scale-105"
                          >
                            <Move className="w-3 h-3" />
                            <span>Move</span>
                          </button>
                          <select
                            value={vehicle.status}
                            onChange={(e) => {
                              e.stopPropagation();
                              handleStatusUpdate(vehicle.id, e.target.value as Vehicle['status']);
                            }}
                            className="text-xs border-none bg-transparent p-0 font-bold cursor-pointer hover:scale-105 transition-transform duration-200"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <option value="Pending">Pending</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Completed">Completed</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  ))}
                  
                  {/* Empty slot indicator */}
                  {(!getVehiclesByDayAndTime[day]?.[timeSlot] || getVehiclesByDayAndTime[day][timeSlot].length === 0) && (
                    <div className="h-full flex items-center justify-center opacity-30">
                      <div className="text-center">
                        <div className="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center mx-auto mb-2">
                          <Clock className="w-4 h-4 text-gray-400" />
                        </div>
                        <div className="text-xs text-gray-400">No installations</div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>


      {/* Enhanced Legend */}
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
        <div className="bg-gradient-to-r from-gray-50 to-slate-50 px-6 py-4 border-b border-gray-200">
          <div className="flex items-center space-x-2">
            <Info className="w-5 h-5 text-gray-600" />
            <h3 className="text-lg font-semibold text-gray-900">Legend & Guide</h3>
          </div>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Status Indicators */}
            <div>
              <h4 className="font-semibold text-gray-800 mb-4 flex items-center space-x-2">
                <Target className="w-4 h-4" />
                <span>Installation Status</span>
              </h4>
              <div className="space-y-3">
                <div className="flex items-center space-x-3">
                  <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center">
                    <CheckCircle2 className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <div className="font-medium text-green-800">Completed</div>
                    <div className="text-xs text-gray-600">Installation finished</div>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <div className="w-6 h-6 rounded-full bg-blue-500 flex items-center justify-center">
                    <Activity className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <div className="font-medium text-blue-800">In Progress</div>
                    <div className="text-xs text-gray-600">Currently being installed</div>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <div className="w-6 h-6 rounded-full bg-yellow-500 flex items-center justify-center">
                    <Clock className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <div className="font-medium text-yellow-800">Pending</div>
                    <div className="text-xs text-gray-600">Waiting to start</div>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Equipment Icons */}
            <div>
              <h4 className="font-semibold text-gray-800 mb-4 flex items-center space-x-2">
                <Settings className="w-4 h-4" />
                <span>Equipment Required</span>
              </h4>
              <div className="space-y-3">
                <div className="flex items-center space-x-3">
                  <div className="w-6 h-6 rounded-lg bg-blue-100 flex items-center justify-center">
                    <Navigation className="w-4 h-4 text-blue-600" />
                  </div>
                  <div>
                    <div className="font-medium text-gray-800">GPS Devices</div>
                    <div className="text-xs text-gray-600">Number of GPS units needed</div>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <div className="w-6 h-6 rounded-lg bg-green-100 flex items-center justify-center">
                    <Fuel className="w-4 h-4 text-green-600" />
                  </div>
                  <div>
                    <div className="font-medium text-gray-800">Fuel Sensors</div>
                    <div className="text-xs text-gray-600">Number of sensors to install</div>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <div className="w-6 h-6 rounded-lg bg-purple-100 flex items-center justify-center">
                    <Move className="w-4 h-4 text-purple-600" />
                  </div>
                  <div>
                    <div className="font-medium text-gray-800">Reschedule</div>
                    <div className="text-xs text-gray-600">Click to move installation</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          
          {/* Quick Tips */}
          <div className="mt-6 p-4 bg-blue-50 rounded-xl border border-blue-100">
            <h5 className="font-semibold text-blue-900 mb-2">💡 Quick Tips</h5>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• Click on any vehicle card to reschedule installation</li>
              <li>• Use the status dropdown to update installation progress</li>
              <li>• Navigate between weeks to view the full project timeline</li>
              <li>• Filter by location or status to focus on specific vehicles</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Reschedule Modal */}
      <RescheduleModal
        isOpen={rescheduleModal.isOpen}
        vehicle={rescheduleModal.vehicle}
        onClose={() => setRescheduleModal({ isOpen: false, vehicle: null })}
        onConfirm={handleRescheduleConfirm}
        availableDays={availableDays}
        currentDay={rescheduleModal.vehicle?.day || 1}
        currentTimeSlot={rescheduleModal.vehicle?.time_slot || actualTimeSlots[0] || '8:30-11:30 AM'}
        availableTimeSlots={actualTimeSlots}
      />
    </div>
  );
});

VehicleScheduleCalendar.displayName = 'VehicleScheduleCalendar';
RescheduleModal.displayName = 'RescheduleModal';

export default VehicleScheduleCalendar;
