import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, LogOut, Plus, Filter, RotateCcw, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { adminApi, publicApi } from '../../services/api';
import FacultyCourseTable from '../../components/faculty/FacultyCourseTable';
import { normalizeBatch, normalizeBatchList } from '../../utils/batchFormat';

const DEFAULT_PROGRAMMES = ['BTech', 'MTech', 'PhD'];
const DEFAULT_BATCHES = [
  '2026 - 2030',
  '2025 - 2029',
  '2024 - 2028',
  '2023 - 2027'
];
const DEFAULT_BRANCHES = ['CSE', 'MnC', 'ECE', 'MAE'];
const DEFAULT_SEMESTERS = [
  'Semester 1',
  'Semester 2',
  'Semester 3',
  'Semester 4',
  'Semester 5',
  'Semester 6',
  'Semester 7',
  'Semester 8',
  'All Semesters'
];

export const FACULTY_FILTER_KEY = 'iiitbh_faculty_filters';

const DEFAULT_FACULTY_FILTERS = {
  programme: 'BTech',
  batch: '2024 - 2028',
  branch: 'CSE',
  semester: 'Semester 5'
};

const getInitialFacultyFilters = () => {
  if (typeof window === 'undefined') return DEFAULT_FACULTY_FILTERS;
  try {
    const saved =
      sessionStorage.getItem(FACULTY_FILTER_KEY) ||
      localStorage.getItem(FACULTY_FILTER_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object') {
        return {
          programme: parsed.programme !== undefined ? parsed.programme : DEFAULT_FACULTY_FILTERS.programme,
          batch: parsed.batch !== undefined ? normalizeBatch(parsed.batch) : DEFAULT_FACULTY_FILTERS.batch,
          branch: parsed.branch !== undefined ? parsed.branch : DEFAULT_FACULTY_FILTERS.branch,
          semester: parsed.semester !== undefined ? parsed.semester : DEFAULT_FACULTY_FILTERS.semester
        };
      }
    }
  } catch (err) {
    // fallback on storage error
  }
  return DEFAULT_FACULTY_FILTERS;
};

/**
 * ManageCoursesPage Component
 * Primary faculty course management dashboard.
 *
 * Strict Design Invariants:
 * - Top Navigation Bar: "Go to Prev Page" action button + "Logout" button with exit icon.
 * - Header: Title "Manage Courses", subtitle "View, add, edit or delete courses."
 * - Primary Action Button: "+ Add New Subject" (Navy/Gold button) linking to /faculty/courses/new.
 * - Filter Bar: Programme, Batch, Branch, Semester dropdowns.
 * - Course Listing Table: Course Code, Course Name, Actions (Update Syllabus & Delete with modal).
 * - STRICTLY NO SIDEBAR (full-width within FacultyLayout).
 * - STRICTLY NO "Download All Syllabi" button here.
 */
const ManageCoursesPage = () => {
  const navigate = useNavigate();
  const { logout } = useAuth();

  // Default filters matching proposed mockup with session/local storage persistence
  const [filters, setFilters] = useState(getInitialFacultyFilters);

  // Synchronize active filters to browser storage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      sessionStorage.setItem(FACULTY_FILTER_KEY, JSON.stringify(filters));
      localStorage.setItem(FACULTY_FILTER_KEY, JSON.stringify(filters));
    } catch (err) {
      // ignore
    }
  }, [filters]);

  // Dynamic filter options state
  const [filterOptions, setFilterOptions] = useState({
    programmes: DEFAULT_PROGRAMMES,
    batches: DEFAULT_BATCHES,
    branches: DEFAULT_BRANCHES,
    semesters: DEFAULT_SEMESTERS
  });

  // Data states
  const [courses, setCourses] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [notification, setNotification] = useState('');

  // 1. Fetch reactive filter options if programme changes
  useEffect(() => {
    let isMounted = true;
    const fetchDynamicFilters = async () => {
      if (!filters.programme) {
        setFilterOptions({
          programmes: DEFAULT_PROGRAMMES,
          batches: DEFAULT_BATCHES,
          branches: DEFAULT_BRANCHES,
          semesters: DEFAULT_SEMESTERS
        });
        return;
      }

      try {
        const data = await publicApi.getFilters(filters.programme);
        if (isMounted && data) {
          setFilterOptions((prev) => ({
            ...prev,
            batches: data.batches?.length ? normalizeBatchList(data.batches) : DEFAULT_BATCHES,
            branches: data.branches?.length ? data.branches : DEFAULT_BRANCHES,
            semesters: data.semesters?.length ? data.semesters : DEFAULT_SEMESTERS
          }));
        }
      } catch (err) {
        // Fallback to static defaults
      }
    };

    fetchDynamicFilters();
    return () => {
      isMounted = false;
    };
  }, [filters.programme]);

  // 2. Fetch courses matching active filters
  const loadCourses = useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMessage('');

      const queryParams = {};
      if (filters.programme) queryParams.programme = filters.programme;
      if (filters.batch) queryParams.batch = filters.batch;
      if (filters.branch) queryParams.branch = filters.branch;
      if (filters.semester && filters.semester !== 'All Semesters') {
        queryParams.semester = filters.semester;
      }

      const data = await adminApi.getCourses(queryParams);
      if (data && data.courses) {
        setCourses(data.courses);
      } else {
        setCourses([]);
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load courses. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  // 3. Handle Course Deletion
  const handleDeleteCourse = async (id, allIds = [id]) => {
    try {
      setIsDeleting(true);
      const targetIds = Array.isArray(allIds) && allIds.length > 0 ? allIds : [id];
      await Promise.all(targetIds.map((targetId) => adminApi.deleteCourse(targetId)));
      setNotification('Course offering deleted successfully.');
      setCourses((prev) => prev.filter((c) => !targetIds.includes(c.id)));
      setTimeout(() => setNotification(''), 4000);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to delete course offering.');
    } finally {
      setIsDeleting(false);
    }
  };

  // 4. Handle Logout Action
  const handleLogout = async () => {
    try {
      try {
        sessionStorage.removeItem(FACULTY_FILTER_KEY);
        localStorage.removeItem(FACULTY_FILTER_KEY);
      } catch (e) {
        // ignore
      }
      await logout();
      navigate('/faculty/login', { replace: true });
    } catch (err) {
      navigate('/faculty/login', { replace: true });
    }
  };

  // 5. Handle Filter Reset
  const handleResetFilters = () => {
    setFilters({
      programme: '',
      batch: '',
      branch: '',
      semester: ''
    });
  };

  const summaryLine = `${filters.semester || 'Semester 5'} · ${
    filters.programme?.toLowerCase() === 'btech' ? 'Btech' : (filters.programme || 'Btech')
  }${filters.branch ? ` (${filters.branch})` : ''}${
    filters.batch ? ` · Batch ${filters.batch}` : ''
  }`;

  return (
    <div className="space-y-6">
      
      {/* 1. Page Header & Primary Action Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Manage Courses
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
            View, add, edit or delete courses.
          </p>
        </div>

        {/* Primary Action Button: Add New Subject */}
        <Link
          to="/faculty/courses/new"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#0b2545] hover:bg-[#07192f] text-white font-semibold text-xs sm:text-sm rounded-md shadow-xs transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4 text-white" />
          <span>Add New Subject</span>
        </Link>
      </div>

      {/* Notification / Alert Banners */}
      {notification && (
        <div
          className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs flex items-center gap-2 shadow-sm"
          role="status"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {errorMessage && (
        <div
          className="p-3.5 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs flex items-center gap-2 shadow-sm"
          role="alert"
        >
          <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* 2. Filter Bar (Course, Batch, Branch, Semester) */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-4 sm:p-5">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-[#f6ba38]" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Course Offering Filters
            </h3>
          </div>
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 font-semibold transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Course Dropdown */}
          <div>
            <label htmlFor="filter-programme" className="block text-xs font-semibold text-slate-700 mb-1">
              Course
            </label>
            <select
              id="filter-programme"
              value={filters.programme}
              onChange={(e) => setFilters((prev) => ({ ...prev, programme: e.target.value }))}
              className="w-full text-xs sm:text-sm bg-white border border-slate-300 rounded-md py-2 px-3 text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#f6ba38] focus:border-slate-400 cursor-pointer"
            >
              <option value="">All Courses</option>
              {filterOptions.programmes.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          {/* Batch Dropdown */}
          <div>
            <label htmlFor="filter-batch" className="block text-xs font-semibold text-slate-700 mb-1">
              Batch
            </label>
            <select
              id="filter-batch"
              value={filters.batch}
              onChange={(e) => setFilters((prev) => ({ ...prev, batch: e.target.value }))}
              className="w-full text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-md py-2 px-3 text-slate-800 focus:outline-none focus:ring-2 focus:ring-institute-gold focus:border-institute-navy"
            >
              <option value="">All Batches</option>
              {filterOptions.batches.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>

          {/* Branch Dropdown */}
          <div>
            <label htmlFor="filter-branch" className="block text-xs font-semibold text-slate-700 mb-1">
              Branch
            </label>
            <select
              id="filter-branch"
              value={filters.branch}
              onChange={(e) => setFilters((prev) => ({ ...prev, branch: e.target.value }))}
              className="w-full text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-md py-2 px-3 text-slate-800 focus:outline-none focus:ring-2 focus:ring-institute-gold focus:border-institute-navy"
            >
              <option value="">All Branches</option>
              {filterOptions.branches.map((br) => (
                <option key={br} value={br}>{br}</option>
              ))}
            </select>
          </div>

          {/* Semester Dropdown */}
          <div>
            <label htmlFor="filter-semester" className="block text-xs font-semibold text-slate-700 mb-1">
              Semester
            </label>
            <select
              id="filter-semester"
              value={filters.semester}
              onChange={(e) => setFilters((prev) => ({ ...prev, semester: e.target.value }))}
              className="w-full text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-md py-2 px-3 text-slate-800 focus:outline-none focus:ring-2 focus:ring-institute-gold focus:border-institute-navy"
            >
              <option value="">All Semesters</option>
              {filterOptions.semesters.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 4. Course Listing Table */}
      <FacultyCourseTable
        courses={courses}
        onDelete={handleDeleteCourse}
        isDeleting={isDeleting}
        isLoading={isLoading}
        summaryLine={summaryLine}
      />

    </div>
  );
};

export default ManageCoursesPage;
