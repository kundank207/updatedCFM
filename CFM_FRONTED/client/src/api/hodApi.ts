import { authFetch } from "@/utils/authFetch";

export const getOverview = async () => {
  const res = await authFetch("/api/hod/overview");
  if (!res.ok) throw new Error("Failed to fetch dashboard overview");
  return res.json();
};

export const getFacultyPerformance = async () => {
  const res = await authFetch("/api/hod/faculty-performance");
  if (!res.ok) throw new Error("Failed to fetch performance");
  return res.json();
};

export const getCalendar = async () => {
  const res = await authFetch("/api/hod/calendar");
  if (!res.ok) throw new Error("Failed to fetch calendar");
  return res.json();
};

export const addEvent = async (event: any) => {
  const res = await authFetch("/api/hod/calendar", {
    method: "POST",
    body: JSON.stringify(event),
  });
  if (!res.ok) throw new Error("Failed to add event");
  return res.json();
};

export const deleteEvent = async (id: number) => {
  const res = await authFetch(`/api/hod/calendar/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error("Failed to delete event");
  return res;
};

/**
 * Admin: List of all HODs for department assignment
 */
export const getHodList = async () => {
  // Fetch only HOD users
  const res = await authFetch("/api/admin/hods");
  if (!res.ok) throw new Error("Failed to fetch HOD list");
  return res.json();
};

// Maintain compatibility for now if needed, but we will update imports
export const hodApi = {
  getOverview,
  getFacultyPerformance,
  getCalendar,
  addEvent,
  deleteEvent,
  getHodList
};
