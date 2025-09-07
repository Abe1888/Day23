'use client'

import React, { useState, memo } from 'react'
import { 
  Truck, Edit3, Trash2, CheckCircle2, Clock, MapPin, 
  AlertTriangle, ChevronUp, ChevronDown, Save, X, Navigation, Fuel
} from 'lucide-react'
import type { Vehicle, Location } from '@/lib/supabase/types'

interface VehicleTableProps {
  vehicles: Vehicle[]
  isLoading: boolean
  editingVehicle: string | null
  locations: Location[]
  onEdit: (id: string) => void
  onCancelEdit: () => void
  onUpdate: (id: string, data: Partial<Vehicle>) => Promise<void>
  onDelete: (id: string) => void
  onStatusUpdate: (id: string, status: Vehicle['status']) => Promise<void>
  sortBy: string
  sortOrder: 'asc' | 'desc'
  onSort: (field: string) => void
}

const VehicleTable = memo(({ 
  vehicles, 
  isLoading, 
  editingVehicle, 
  locations,
  onEdit, 
  onCancelEdit, 
  onUpdate, 
  onDelete, 
  onStatusUpdate,
  sortBy,
  sortOrder,
  onSort
}: VehicleTableProps) => {
  const [editFormData, setEditFormData] = useState<Partial<Vehicle>>({})

  const handleEditStart = (vehicle: Vehicle) => {
    setEditFormData(vehicle)
    onEdit(vehicle.id)
  }

  const handleEditSave = async () => {
    if (editingVehicle && editFormData) {
      try {
        await onUpdate(editingVehicle, editFormData)
        onCancelEdit()
        setEditFormData({})
      } catch (error) {
        console.error('Failed to update vehicle:', error)
      }
    }
  }

  const handleEditCancel = () => {
    onCancelEdit()
    setEditFormData({})
  }

  const getStatusIcon = (status: Vehicle['status']) => {
    switch (status) {
      case 'Completed':
        return <CheckCircle2 className="w-4 h-4 text-green-600" />
      case 'In Progress':
        return <Clock className="w-4 h-4 text-blue-600" />
      case 'Pending':
        return <AlertTriangle className="w-4 h-4 text-yellow-600" />
      default:
        return <AlertTriangle className="w-4 h-4 text-slate-600" />
    }
  }

  const getStatusColor = (status: Vehicle['status']) => {
    switch (status) {
      case 'Completed':
        return 'bg-green-50 text-green-700 border-green-200'
      case 'In Progress':
        return 'bg-blue-50 text-blue-700 border-blue-200'
      case 'Pending':
        return 'bg-yellow-50 text-yellow-700 border-yellow-200'
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200'
    }
  }

  const SortButton = ({ field, children }: { field: string; children: React.ReactNode }) => (
    <button
      onClick={() => onSort(field)}
      className="flex items-center space-x-1 text-left font-medium text-slate-700 hover:text-slate-900"
    >
      <span>{children}</span>
      {sortBy === field && (
        sortOrder === 'asc' ? 
          <ChevronUp className="w-4 h-4" /> : 
          <ChevronDown className="w-4 h-4" />
      )}
    </button>
  )

  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 text-center">
        <div className="animate-spin w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full mx-auto mb-4"></div>
        <p className="text-slate-600">Loading vehicles...</p>
      </div>
    )
  }

  if (vehicles.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 text-center">
        <Truck className="w-12 h-12 text-slate-400 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-slate-900 mb-2">No Vehicles Found</h3>
        <p className="text-sm text-slate-600">No vehicles match your current filters.</p>
      </div>
    )
  }

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                <SortButton field="id">Vehicle ID</SortButton>
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                <SortButton field="type">Type</SortButton>
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                <SortButton field="location">Location</SortButton>
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                <SortButton field="day">Day</SortButton>
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                Time Slot
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                <SortButton field="status">Status</SortButton>
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                Equipment
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-slate-200">
            {vehicles.map((vehicle) => (
              <tr key={vehicle.id} className="hover:bg-slate-50">
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center">
                    <Truck className="w-4 h-4 text-slate-600 mr-2" />
                    {editingVehicle === vehicle.id ? (
                      <input
                        type="text"
                        value={editFormData.id || ''}
                        onChange={(e) => setEditFormData({ ...editFormData, id: e.target.value })}
                        className="px-2 py-1 text-sm border border-slate-300 rounded"
                      />
                    ) : (
                      <span className="text-sm font-medium text-slate-900">{vehicle.id}</span>
                    )}
                  </div>
                </td>

                <td className="px-6 py-4 whitespace-nowrap">
                  {editingVehicle === vehicle.id ? (
                    <input
                      type="text"
                      value={editFormData.type || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, type: e.target.value })}
                      className="px-2 py-1 text-sm border border-slate-300 rounded w-full"
                    />
                  ) : (
                    <span className="text-sm text-slate-900">{vehicle.type}</span>
                  )}
                </td>

                <td className="px-6 py-4 whitespace-nowrap">
                  {editingVehicle === vehicle.id ? (
                    <select
                      value={editFormData.location || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, location: e.target.value })}
                      className="px-2 py-1 text-sm border border-slate-300 rounded w-full"
                    >
                      {locations.map(location => (
                        <option key={location.name} value={location.name}>
                          {location.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="flex items-center">
                      <MapPin className="w-4 h-4 text-slate-600 mr-1" />
                      <span className="text-sm text-slate-900">{vehicle.location}</span>
                    </div>
                  )}
                </td>

                <td className="px-6 py-4 whitespace-nowrap">
                  {editingVehicle === vehicle.id ? (
                    <input
                      type="number"
                      min="1"
                      value={editFormData.day || 1}
                      onChange={(e) => setEditFormData({ ...editFormData, day: Number(e.target.value) })}
                      className="px-2 py-1 text-sm border border-slate-300 rounded w-20"
                    />
                  ) : (
                    <span className="text-sm font-medium text-slate-900">Day {vehicle.day}</span>
                  )}
                </td>

                <td className="px-6 py-4 whitespace-nowrap">
                  {editingVehicle === vehicle.id ? (
                    <input
                      type="text"
                      value={editFormData.time_slot || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, time_slot: e.target.value })}
                      className="px-2 py-1 text-sm border border-slate-300 rounded w-full"
                    />
                  ) : (
                    <span className="text-sm text-slate-600">{vehicle.time_slot}</span>
                  )}
                </td>

                <td className="px-6 py-4 whitespace-nowrap">
                  {editingVehicle === vehicle.id ? (
                    <select
                      value={editFormData.status || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value as Vehicle['status'] })}
                      className="px-2 py-1 text-sm border border-slate-300 rounded w-full"
                    >
                      <option value="Pending">Pending</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                    </select>
                  ) : (
                    <div className="flex items-center space-x-2">
                      {getStatusIcon(vehicle.status)}
                      <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full border ${getStatusColor(vehicle.status)}`}>
                        {vehicle.status}
                      </span>
                    </div>
                  )}
                </td>

                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center space-x-4 text-xs text-slate-600">
                    <div className="flex items-center space-x-1">
                      <Navigation className="w-3 h-3" />
                      <span>{vehicle.gps_required}</span>
                    </div>
                    <div className="flex items-center space-x-1">
                      <Fuel className="w-3 h-3" />
                      <span>{vehicle.fuel_sensors}</span>
                    </div>
                    <div className="flex items-center space-x-1">
                      <div className="w-3 h-3 bg-slate-400 rounded-full"></div>
                      <span>{vehicle.fuel_tanks}</span>
                    </div>
                  </div>
                </td>

                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  {editingVehicle === vehicle.id ? (
                    <div className="flex items-center space-x-2 justify-end">
                      <button
                        onClick={handleEditSave}
                        className="text-green-600 hover:text-green-900 p-1"
                      >
                        <Save className="w-4 h-4" />
                      </button>
                      <button
                        onClick={handleEditCancel}
                        className="text-slate-600 hover:text-slate-900 p-1"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center space-x-2 justify-end">
                      <button
                        onClick={() => handleEditStart(vehicle)}
                        className="text-blue-600 hover:text-blue-900 p-1"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onDelete(vehicle.id)}
                        className="text-red-600 hover:text-red-900 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Quick Status Update Bar */}
      <div className="bg-slate-50 px-6 py-3 border-t border-slate-200">
        <div className="flex items-center justify-between">
          <div className="text-sm text-slate-600">
            {vehicles.length} vehicle{vehicles.length !== 1 ? 's' : ''} total
          </div>
          <div className="flex items-center space-x-4 text-xs">
            <div className="flex items-center space-x-1">
              <div className="w-3 h-3 bg-green-500 rounded-full"></div>
              <span>{vehicles.filter(v => v.status === 'Completed').length} Completed</span>
            </div>
            <div className="flex items-center space-x-1">
              <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
              <span>{vehicles.filter(v => v.status === 'In Progress').length} In Progress</span>
            </div>
            <div className="flex items-center space-x-1">
              <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
              <span>{vehicles.filter(v => v.status === 'Pending').length} Pending</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
})

VehicleTable.displayName = 'VehicleTable'

export default VehicleTable
