import React, { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, MapPin, User, Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import html2pdf from "html2pdf.js";
import timetableData from "@/data/timetable.json";

interface Cohort {
  id: number;
  name: string;
  display_name: string;
  academic_year: string;
  program_type: string | null;
  section_name: string | null;
  is_active: boolean;
}

interface Lesson {
  id: string;
  lesson_name: string;
  cohort_name: string;
  instructor_name: string | null;
  room_name: string | null;
  start_time: string;
  end_time: string;
  day_of_week: number;
}

interface TimetableSession {
  Course: string;
  Instructor: string;
  Classroom: string;
  Type: string;
  Time: string;
}

const Schedule: React.FC = () => {
  const { toast } = useToast();
  const { user } = useAuth();
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [selectedCohortId, setSelectedCohortId] = useState<number | null>(null);
  const [selectedCohort, setSelectedCohort] = useState<string>("");
  const [sections, setSections] = useState<string[]>([]);
  const [selectedSection, setSelectedSection] = useState<string>("");
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [timetable, setTimetable] = useState<
    Record<string, Record<string, TimetableSession>>
  >({});
  const [loading, setLoading] = useState(true);
  const [loadingLessons, setLoadingLessons] = useState(false);
  const [selectedDays, setSelectedDays] = useState<string[]>([]);
  const [sortAsc, setSortAsc] = useState(true);

  // Only weekdays (exclude Saturday & Sunday)
  const daysOfWeek = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

  useEffect(() => {
    fetchCohorts();
  }, []);

  // Extract cohorts from timetable.json
  const fetchCohorts = async () => {
    try {
      setLoading(true);
      const timetableTerms = timetableData as any;
      const termKey = Object.keys(timetableTerms)[0];
      const cohortList = Object.keys(timetableTerms[termKey] || {});

      const uniqueCohorts = [
        ...new Set(cohortList.map((c) => c.split("_").slice(0, -1).join("_"))),
      ];
      setCohorts(
        uniqueCohorts.map((name, idx) => ({
          id: idx,
          name,
          // show display name without underscores
          display_name: name.replace(/_/g, " "),
          academic_year: "",
          program_type: null,
          section_name: null,
          is_active: true,
        }))
      );
    } catch (error) {
      console.error("Error fetching cohorts:", error);
      toast({
        title: "Error",
        description: "Failed to load cohorts. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Styling helpers for courses (deterministic colors)
  const colorPalette = [
    "#06b6d4",
    "#3b82f6",
    "#6366f1",
    "#a78bfa",
    "#ec4899",
    "#ef4444",
    "#fb923c",
    "#f59e0b",
    "#84cc16",
    "#10b981",
    "#06b6d4",
  ];

  const hashStringToIndex = (s: string) => {
    let h = 0;
    for (let i = 0; i < s.length; i++) {
      h = (h << 5) - h + s.charCodeAt(i);
      h |= 0;
    }
    return Math.abs(h) % colorPalette.length;
  };

  const getColorForCourse = (course?: string) => {
    if (!course) return colorPalette[0];
    return colorPalette[hashStringToIndex(course)];
  };

  const hexToRgba = (hex: string, alpha = 0.08) => {
    const h = hex.replace("#", "");
    const r = parseInt(h.substring(0, 2), 16);
    const g = parseInt(h.substring(2, 4), 16);
    const b = parseInt(h.substring(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  };

  // Update sections when cohort changes
  useEffect(() => {
    if (selectedCohort) {
      const timetableTerms = timetableData as any;
      const termKey = Object.keys(timetableTerms)[0];
      const allCohorts = Object.keys(timetableTerms[termKey] || {});

      const matchingSections = allCohorts
        .filter((c) => c.startsWith(selectedCohort))
        .map((c) => {
          const parts = c.split("_");
          return parts[parts.length - 1];
        });

      setSections(matchingSections);
      setSelectedSection("");
      setTimetable({});
    }
  }, [selectedCohort]);

  // Load timetable when section changes
  useEffect(() => {
    if (selectedCohort && selectedSection) {
      loadTimetable(selectedCohort, selectedSection);
    }
  }, [selectedSection]);

  // initialize selected days when timetable loads
  useEffect(() => {
    if (Object.keys(timetable).length > 0) {
      // default to all days present in timetable, in week order
      const presentDays = daysOfWeek.filter(
        (d) => timetable[d] && Object.keys(timetable[d]).length > 0
      );
      setSelectedDays(presentDays.length > 0 ? presentDays : daysOfWeek);
    } else {
      setSelectedDays([]);
    }
  }, [timetable]);

  const loadTimetable = (cohort: string, section: string) => {
    try {
      setLoadingLessons(true);
      const timetableTerms = timetableData as any;
      const termKey = Object.keys(timetableTerms)[0];
      const cohortKey = `${cohort}_${section}`;

      if (timetableTerms[termKey][cohortKey]) {
        setTimetable(timetableTerms[termKey][cohortKey]);
      }
    } catch (error) {
      console.error("Error loading timetable:", error);
      toast({
        title: "Error",
        description: "Failed to load timetable. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoadingLessons(false);
    }
  };

  const generatePDF = () => {
    const element = document.getElementById("timetable-pdf");
    if (!element) return;

    const cohortDisplay =
      cohorts.find((c) => c.name === selectedCohort)?.display_name ||
      selectedCohort;

    const opt = {
      margin: 10,
      filename: `${cohortDisplay.replace(
        /\s+/g,
        "_"
      )}_${selectedSection}_timetable.pdf`,
      image: { type: "jpeg" as const, quality: 0.98 },
      html2canvas: { scale: 2 },
      jsPDF: {
        orientation: "portrait" as const,
        unit: "mm" as const,
        format: "a4" as const,
      },
    };

    html2pdf().set(opt).from(element).save();
  };

  const toggleDay = (day: string) => {
    setSelectedDays((prev) => {
      if (prev.includes(day)) return prev.filter((d) => d !== day);
      return [...prev, day];
    });
  };

  const daysToDisplay = (() => {
    const list =
      selectedDays && selectedDays.length > 0
        ? selectedDays.slice()
        : daysOfWeek.slice();
    // sort by daysOfWeek order
    list.sort((a, b) => daysOfWeek.indexOf(a) - daysOfWeek.indexOf(b));
    if (!sortAsc) list.reverse();
    return list;
  })();

  const handlePrint = () => {
    const element = document.getElementById("timetable-pdf");
    if (!element) return;

    const printWindow = window.open("", "", "height=400,width=600");
    if (printWindow) {
      printWindow.document.write(element.innerHTML);
      printWindow.document.close();
      printWindow.print();
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-3">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="text-muted-foreground">Loading cohorts...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-foreground">My Timetable</h1>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          View your personalized weekly timetable based on your selected cohort
          and section.
        </p>
      </div>

      {/* Selection Cards */}
      <div className="grid md:grid-cols-2 gap-4 max-w-3xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              Select Cohort
            </CardTitle>
            <CardDescription>Choose your academic program</CardDescription>
          </CardHeader>
          <CardContent>
            <Select
              value={selectedCohort}
              onValueChange={(value) => {
                setSelectedCohort(value);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select cohort" />
              </SelectTrigger>
              <SelectContent className="bg-background border border-border shadow-lg z-50">
                {cohorts.map((cohort) => (
                  <SelectItem key={cohort.id} value={cohort.name}>
                    {cohort.display_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="w-5 h-5" />
              Select Section
            </CardTitle>
            <CardDescription>Choose your section</CardDescription>
          </CardHeader>
          <CardContent>
            <Select
              value={selectedSection}
              onValueChange={setSelectedSection}
              disabled={!selectedCohort || sections.length === 0}
            >
              <SelectTrigger>
                <SelectValue
                  placeholder={
                    selectedCohort ? "Select section" : "Choose cohort first"
                  }
                />
              </SelectTrigger>
              <SelectContent className="bg-background border border-border shadow-lg z-50">
                {sections.map((section) => (
                  <SelectItem key={section} value={section}>
                    Section {section}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      </div>

      {loadingLessons && (
        <div className="flex items-center justify-center py-12">
          <div className="text-center space-y-3">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="text-muted-foreground">Loading timetable...</p>
          </div>
        </div>
      )}

      {!loadingLessons &&
        selectedCohort &&
        selectedSection &&
        Object.keys(timetable).length === 0 && (
          <Card className="max-w-4xl mx-auto">
            <CardContent className="py-12">
              <div className="text-center space-y-2">
                <Calendar className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold">No Timetable Found</h3>
                <p className="text-muted-foreground">
                  There is no timetable available for {selectedCohort} - Section{" "}
                  {selectedSection}.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

      {!loadingLessons &&
        selectedCohort &&
        selectedSection &&
        Object.keys(timetable).length > 0 && (
          <>
            {/* Download and Print Buttons */}
            <div className="flex gap-3 justify-center max-w-4xl mx-auto">
              <Button
                onClick={generatePDF}
                className="flex items-center gap-2"
                variant="default"
              >
                <Download className="w-4 h-4" />
                Download as PDF
              </Button>
              <Button
                onClick={handlePrint}
                className="flex items-center gap-2"
                variant="outline"
              >
                <Printer className="w-4 h-4" />
                Print
              </Button>
            </div>

            {/* Day filter chips and sort */}
            <div className="flex items-center gap-3 justify-center mt-3 mb-2 max-w-4xl mx-auto flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                {daysOfWeek.map((day) => {
                  const active = selectedDays.includes(day);
                  return (
                    <button
                      key={day}
                      onClick={() => toggleDay(day)}
                      className={`text-xs px-3 py-1 rounded-full transition-colors border ${
                        active
                          ? "bg-green-600 text-white border-green-600"
                          : "bg-gray-100 text-gray-700 border-gray-200"
                      }`}
                    >
                      {day.slice(0, 3)}
                    </button>
                  );
                })}
              </div>
              <div className="ml-2">
                <button
                  onClick={() => setSortAsc((s) => !s)}
                  className="text-xs px-3 py-1 rounded-full border bg-white text-gray-700 border-gray-200"
                >
                  Sort: {sortAsc ? "Mon→Sun" : "Sun→Mon"}
                </button>
              </div>
            </div>

            {/* PDF Content */}
            <div
              id="timetable-pdf"
              className="max-w-4xl mx-auto bg-white rounded-xl shadow-2xl overflow-hidden"
              style={{ fontFamily: "'Segoe UI', 'Roboto', sans-serif" }}
            >
              {/* Fancy Compact Header */}
              <div className="bg-gradient-to-br from-green-700 via-green-600 to-green-500 text-white p-6 relative overflow-hidden">
                <div className="absolute inset-0 opacity-10">
                  <div className="absolute top-0 right-0 w-40 h-40 bg-white rounded-full -mr-20 -mt-20"></div>
                  <div className="absolute bottom-0 left-0 w-32 h-32 bg-white rounded-full -ml-16 -mb-16"></div>
                </div>
                <div className="relative z-10">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h1 className="text-2xl font-bold">Weekly Schedule</h1>
                      <p className="text-sm opacity-90 mt-1">
                        {user?.user_metadata?.full_name ||
                          user?.user_metadata?.name ||
                          user?.email?.split("@")[0] ||
                          "Student"}
                      </p>
                    </div>
                    <div className="text-right text-sm">
                      <p className="font-semibold">{selectedCohort}</p>
                      <p className="opacity-90">Section {selectedSection}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Timetable Content (Days as Columns, Times as Rows) */}
              <div className="p-5">
                {(() => {
                  const days = daysToDisplay;
                  const timeSet = new Set<string>();

                  const cleanKey = (t: string) => (t || "").replace(/\s/g, "");
                  const timeStartMinutes = (t: string) => {
                    try {
                      const cleaned = cleanKey(t);
                      const start = cleaned.split(/-|–|—/)[0];
                      const [h, m] = start.split(":");
                      return (
                        parseInt(h || "0", 10) * 60 + parseInt(m || "0", 10)
                      );
                    } catch (e) {
                      return 0;
                    }
                  };

                  // collect times across selected days
                  days.forEach((day) => {
                    const daySessions =
                      timetable[day as keyof typeof timetable];
                    if (!daySessions) return;
                    Object.values(daySessions).forEach((s) => {
                      if (s?.Time) timeSet.add(cleanKey(s.Time));
                    });
                  });

                  const times = Array.from(timeSet);
                  times.sort(
                    (a, b) => timeStartMinutes(a) - timeStartMinutes(b)
                  );

                  // ...existing code...
                  return (
                    <div className="overflow-x-auto">
                      <style>{`
                        .course-chip { border-radius:8px; padding:8px; box-shadow:0 1px 2px rgba(16,24,40,0.04); }
                        .timetable-table { table-layout: fixed; min-width: 600px; width: 100%; border-collapse: collapse; }
                        .timetable-table th, .timetable-table td { vertical-align: top; border-bottom: 1px solid #eee; padding: 8px; }
                        .timetable-time { width: 100px; white-space: nowrap; }
                        .timetable-cell { max-height: 120px; overflow: hidden; }
                        .course-chip .text-sm { font-size: 12px; }
                        @media (max-width: 900px) {
                          .timetable-table { min-width: 600px; }
                        }
                        @media (max-width: 600px) {
                          .timetable-table { min-width: 500px; }
                        }
                      `}</style>
                      <table
                        className="timetable-table border-separate border-spacing-0 w-full rounded-xl overflow-hidden shadow-xl"
                        style={{
                          background:
                            "linear-gradient(135deg, #e6f9ed 0%, #f0fff4 100%)",
                          border: "2px solid #22c55e",
                          boxShadow: "0 4px 24px rgba(34,197,94,0.08)",
                        }}
                      >
                        <thead>
                          <tr>
                            <th
                              className="timetable-time text-green-700 bg-green-100 border-b-2 border-green-300"
                              style={{ borderRight: "2px solid #22c55e" }}
                            >
                              Time
                            </th>
                            {days.map((day, i) => (
                              <th
                                key={day}
                                className="text-green-700 bg-green-100 border-b-2 border-green-300"
                                style={{
                                  borderRight:
                                    i === days.length - 1
                                      ? undefined
                                      : "2px solid #22c55e",
                                }}
                              >
                                {day}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {times.length === 0 && (
                            <tr>
                              <td
                                colSpan={days.length + 1}
                                className="py-6 text-center text-sm text-gray-500 bg-green-50 border-b-2 border-green-200"
                              >
                                No timetable entries for selected section.
                              </td>
                            </tr>
                          )}
                          {times.map((timeKey) => (
                            <tr key={timeKey}>
                              <td
                                className="timetable-time text-xs font-mono text-green-900 bg-green-50 border-b-2 border-green-200"
                                style={{ borderRight: "2px solid #22c55e" }}
                              >
                                {timeKey.replace(/-/g, " - ")}
                              </td>
                              {days.map((day, i) => {
                                const daySessions =
                                  timetable[day as keyof typeof timetable] ||
                                  {};
                                const matching = Object.values(
                                  daySessions
                                ).filter(
                                  (s) =>
                                    (s?.Time || "").replace(/\s/g, "") ===
                                    timeKey
                                );
                                if (matching.length === 0) {
                                  return (
                                    <td
                                      key={day}
                                      className="text-xs text-gray-500 bg-green-50 border-b-2 border-green-200"
                                      style={{
                                        borderRight:
                                          i === days.length - 1
                                            ? undefined
                                            : "2px solid #22c55e",
                                      }}
                                    >
                                      —
                                    </td>
                                  );
                                }
                                return (
                                  <td
                                    key={day}
                                    className="timetable-cell bg-green-50 border-b-2 border-green-200"
                                    style={{
                                      borderRight:
                                        i === days.length - 1
                                          ? undefined
                                          : "2px solid #22c55e",
                                    }}
                                  >
                                    <div className="space-y-2">
                                      {matching.map((session, idx) => {
                                        const color = getColorForCourse(
                                          session.Course
                                        );
                                        return (
                                          <div
                                            key={idx}
                                            className="course-chip"
                                            style={{
                                              borderLeft: `4px solid ${color}`,
                                              background: hexToRgba(
                                                color,
                                                0.13
                                              ),
                                              boxShadow:
                                                "0 2px 8px rgba(34,197,94,0.07)",
                                              borderRadius: "10px",
                                              border: "1.5px solid #22c55e",
                                            }}
                                          >
                                            <div className="text-sm font-semibold text-green-900 truncate">
                                              {session.Course}
                                            </div>
                                            <div className="text-xs text-green-700">
                                              {session.Instructor || "TBA"}
                                            </div>
                                            <div className="text-xs text-green-700">
                                              {session.Classroom &&
                                              session.Classroom !== "N/A"
                                                ? session.Classroom
                                                : "TBA"}
                                            </div>
                                            <div
                                              className="text-xs mt-1 inline-block px-2 py-0.5 rounded-full"
                                              style={{
                                                backgroundColor: hexToRgba(
                                                  color,
                                                  0.18
                                                ),
                                                color: "#166534",
                                                border: "1px solid #22c55e",
                                              }}
                                            >
                                              {session.Type}
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
              </div>

              {/* Footer */}
              <div className="mt-4 pt-3 border-t border-gray-200 text-center">
                <p className="text-xs text-gray-500">
                  Generated on {new Date().toLocaleDateString()}
                </p>
                <p className="text-xs text-gray-400 mt-1">Nava Tables</p>
              </div>
            </div>
          </>
        )}
    </div>
  );
};

export default Schedule;
