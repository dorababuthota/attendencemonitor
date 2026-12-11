import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import { ReferenceDataProvider } from "@/context/ReferenceDataContext";
import { queryClient } from "@/lib/queryClient";
import { isSupabaseConfigured } from "@/lib/env";
import { ToastProvider } from "@/components/ui/Toast";
import { AppLayout } from "@/components/layout/AppLayout";
import { HomeRedirect, RequireAuth, RoleGuard } from "@/components/layout/guards";
import { LoginPage } from "@/pages/LoginPage";
import { PrincipalSetupPage } from "@/pages/PrincipalSetupPage";
import { PrincipalDashboard } from "@/pages/PrincipalDashboard";
import { HodDashboard } from "@/pages/HodDashboard";
import { AttendanceWorkspacePage } from "@/pages/AttendanceWorkspacePage";
import { RegisterPage } from "@/pages/RegisterPage";
import { MonitorPage } from "@/pages/MonitorPage";
import { StudentsPage } from "@/pages/StudentsPage";
import { FacultyPage } from "@/pages/FacultyPage";
import { SubjectsPage } from "@/pages/SubjectsPage";
import { AssignmentsPage } from "@/pages/AssignmentsPage";
import { TimetablePage } from "@/pages/TimetablePage";
import { CorrectionsPage } from "@/pages/CorrectionsPage";
import { SchedulePage } from "@/pages/SchedulePage";
import { AcademicYearsPage } from "@/pages/AcademicYearsPage";
import { StaffDirectoryPage } from "@/pages/StaffDirectoryPage";
import { MyRegistersPage } from "@/pages/MyRegistersPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { SetupPage } from "@/pages/SetupPage";

export default function App() {
  if (!isSupabaseConfigured) {
    return <SetupPage />;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <ReferenceDataProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/setup-principal" element={<PrincipalSetupPage />} />
                <Route element={<RequireAuth />}>
                  <Route element={<AppLayout />}>
                    <Route index element={<HomeRedirect />} />
                    <Route
                      path="principal"
                      element={
                        <RoleGuard roles={["principal"]}>
                          <PrincipalDashboard />
                        </RoleGuard>
                      }
                    />
                    <Route
                      path="branch"
                      element={
                        <RoleGuard roles={["hod"]}>
                          <HodDashboard />
                        </RoleGuard>
                      }
                    />
                    <Route
                      path="attendance"
                      element={
                        <RoleGuard roles={["hod", "faculty"]}>
                          <AttendanceWorkspacePage />
                        </RoleGuard>
                      }
                    />
                    <Route
                      path="attendance/:registerId"
                      element={
                        <RoleGuard roles={["principal", "hod", "faculty"]}>
                          <RegisterPage />
                        </RoleGuard>
                      }
                    />
                    <Route
                      path="monitor"
                      element={
                        <RoleGuard roles={["principal", "hod"]}>
                          <MonitorPage />
                        </RoleGuard>
                      }
                    />
                    <Route
                      path="corrections"
                      element={
                        <RoleGuard roles={["principal", "hod"]}>
                          <CorrectionsPage />
                        </RoleGuard>
                      }
                    />
                    <Route
                      path="students"
                      element={
                        <RoleGuard roles={["hod"]}>
                          <StudentsPage />
                        </RoleGuard>
                      }
                    />
                    <Route
                      path="faculty"
                      element={
                        <RoleGuard roles={["hod"]}>
                          <FacultyPage />
                        </RoleGuard>
                      }
                    />
                    <Route
                      path="subjects"
                      element={
                        <RoleGuard roles={["hod"]}>
                          <SubjectsPage />
                        </RoleGuard>
                      }
                    />
                    <Route
                      path="assignments"
                      element={
                        <RoleGuard roles={["hod"]}>
                          <AssignmentsPage />
                        </RoleGuard>
                      }
                    />
                    <Route
                      path="timetable"
                      element={
                        <RoleGuard roles={["hod", "faculty"]}>
                          <TimetablePage />
                        </RoleGuard>
                      }
                    />
                    <Route
                      path="my-registers"
                      element={
                        <RoleGuard roles={["faculty"]}>
                          <MyRegistersPage />
                        </RoleGuard>
                      }
                    />
                    <Route
                      path="settings/academic-years"
                      element={
                        <RoleGuard roles={["principal"]}>
                          <AcademicYearsPage />
                        </RoleGuard>
                      }
                    />
                    <Route
                      path="settings/schedule"
                      element={
                        <RoleGuard roles={["principal"]}>
                          <SchedulePage />
                        </RoleGuard>
                      }
                    />
                    <Route
                      path="directory"
                      element={
                        <RoleGuard roles={["principal"]}>
                          <StaffDirectoryPage />
                        </RoleGuard>
                      }
                    />
                    <Route path="*" element={<NotFoundPage />} />
                  </Route>
                </Route>
                <Route path="*" element={<Navigate to="/login" replace />} />
              </Routes>
            </BrowserRouter>
          </ReferenceDataProvider>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
