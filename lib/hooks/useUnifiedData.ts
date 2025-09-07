'use client'

import useSWR from 'swr'
import { supabase } from '@/lib/supabase/client'
import type { Vehicle, Location, TeamMember, Task } from '@/lib/supabase/types'

// Production-optimized fetcher with error handling and performance logging
async function optimizedFetcher<T>(
  table: string,
  select: string = '*',
  orderBy?: { column: string; ascending?: boolean },
  limit?: number
): Promise<T[]> {
  const startTime = performance.now()
  
  let query = supabase.from(table).select(select)
  
  if (orderBy) {
    query = query.order(orderBy.column, { ascending: orderBy.ascending ?? true })
  }
  
  if (limit && limit > 0) {
    query = query.limit(limit)
  }
  
  const { data, error } = await query
  
  // Performance monitoring in development
  if (process.env.NODE_ENV === 'development') {
    const duration = performance.now() - startTime
    console.log(`📊 ${table} query took ${duration.toFixed(2)}ms`)
  }
  
  if (error) {
    console.error(`❌ Database error fetching ${table}:`, error)
    throw new Error(`Failed to fetch ${table}: ${error.message}`)
  }
  
  return data || []
}

// Unified SWR configuration for production
const PRODUCTION_SWR_CONFIG = {
  revalidateOnFocus: false,
  revalidateOnReconnect: true,
  refreshInterval: 0, // Disable automatic refresh
  dedupingInterval: 30000, // 30 seconds
  errorRetryCount: 3,
  errorRetryInterval: 2000,
  keepPreviousData: true,
  fallbackData: [],
}

// 🚀 HIGH-PERFORMANCE VEHICLES HOOK
export function useVehicles() {
  return useSWR<Vehicle[]>(
    'vehicles-unified',
    () => optimizedFetcher<Vehicle>('vehicles', '*', { column: 'day', ascending: true }),
    {
      ...PRODUCTION_SWR_CONFIG,
      refreshInterval: 60000, // 1 minute for vehicles
    }
  )
}

// 🏢 LOCATIONS HOOK (rarely changes)
export function useLocations() {
  return useSWR<Location[]>(
    'locations-unified',
    () => optimizedFetcher<Location>('locations'),
    {
      ...PRODUCTION_SWR_CONFIG,
      refreshInterval: 300000, // 5 minutes (locations change rarely)
    }
  )
}

// 👥 TEAM MEMBERS HOOK (rarely changes)
export function useTeamMembers() {
  return useSWR<TeamMember[]>(
    'team_members-unified',
    () => optimizedFetcher<TeamMember>('team_members', '*', { column: 'name', ascending: true }),
    {
      ...PRODUCTION_SWR_CONFIG,
      refreshInterval: 300000, // 5 minutes
    }
  )
}

// ✅ TASKS HOOK (more dynamic)
export function useTasks(limit?: number) {
  return useSWR<Task[]>(
    limit ? `tasks-unified-${limit}` : 'tasks-unified',
    () => optimizedFetcher<Task>('tasks', '*', { column: 'created_at', ascending: false }, limit),
    {
      ...PRODUCTION_SWR_CONFIG,
      refreshInterval: 120000, // 2 minutes for tasks
    }
  )
}

// 📊 STATS HOOKS (computed from main data)
export function useVehicleStats() {
  const { data: vehicles = [], isLoading, error, mutate } = useVehicles()
  
  const stats = {
    total: vehicles.length,
    completed: vehicles.filter(v => v.status === 'Completed').length,
    inProgress: vehicles.filter(v => v.status === 'In Progress').length,
    pending: vehicles.filter(v => v.status === 'Pending').length,
    byLocation: vehicles.reduce((acc, v) => {
      acc[v.location] = (acc[v.location] || 0) + 1
      return acc
    }, {} as Record<string, number>)
  }
  
  return { data: stats, isLoading, error, mutate }
}

export function useLocationStats() {
  const { data: vehicles = [], isLoading: vehiclesLoading } = useVehicles()
  const { data: locations = [], isLoading: locationsLoading } = useLocations()
  
  const isLoading = vehiclesLoading || locationsLoading
  
  const locationStats = locations.map(location => {
    const locationVehicles = vehicles.filter(v => v.location === location.name)
    const completed = locationVehicles.filter(v => v.status === 'Completed').length
    const inProgress = locationVehicles.filter(v => v.status === 'In Progress').length
    const pending = locationVehicles.filter(v => v.status === 'Pending').length
    const total = locationVehicles.length
    const progress = total > 0 ? Math.round((completed / total) * 100) : 0
    
    return {
      ...location,
      actualVehicles: total,
      completed,
      inProgress,
      pending,
      progress,
      gps_devices: location.gps_devices,
      fuel_sensors: location.fuel_sensors
    }
  })
  
  return { data: locationStats, isLoading }
}

// 🚄 PREFETCH FUNCTIONS FOR INSTANT NAVIGATION
export function prefetchVehicles() {
  if (typeof window !== 'undefined') {
    requestIdleCallback(() => {
      optimizedFetcher<Vehicle>('vehicles', '*', { column: 'day', ascending: true }).catch(() => {})
    })
  }
}

export function prefetchLocations() {
  if (typeof window !== 'undefined') {
    requestIdleCallback(() => {
      optimizedFetcher<Location>('locations').catch(() => {})
    })
  }
}

export function prefetchTeamMembers() {
  if (typeof window !== 'undefined') {
    requestIdleCallback(() => {
      optimizedFetcher<TeamMember>('team_members', '*', { column: 'name', ascending: true }).catch(() => {})
    })
  }
}

// 🎯 SMART PREFETCH - Only prefetch what's needed for the route
export function prefetchForRoute(route: string) {
  if (typeof window !== 'undefined') {
    switch (route) {
      case '/':
      case '/dashboard':
        prefetchVehicles()
        prefetchLocations()
        break
      case '/schedule':
      case '/timeline':
      case '/gantt':
        prefetchVehicles()
        prefetchLocations()
        break
      case '/team':
        prefetchTeamMembers()
        break
      case '/tasks':
        requestIdleCallback(() => {
          optimizedFetcher<Task>('tasks', '*', { column: 'created_at', ascending: false }, 50).catch(() => {})
        })
        break
    }
  }
}

// 🔄 MANUAL REFRESH FUNCTION
export function refreshAllData() {
  if (typeof window !== 'undefined') {
    // Use SWR's mutate to refresh all cached data
    import('swr').then(({ mutate }) => {
      mutate('vehicles-unified')
      mutate('locations-unified') 
      mutate('team_members-unified')
      mutate('tasks-unified')
    })
  }
}
