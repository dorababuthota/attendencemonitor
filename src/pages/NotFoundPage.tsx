import { ArrowLeft, GraduationCap, SearchX } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth, roleHome } from "@/context/AuthContext";
import { Card, EmptyState } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

export function NotFoundPage() {
  const { profile } = useAuth();
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <Card className="w-full max-w-lg">
        <EmptyState
          title="Page not found"
          description="The page you followed does not exist, or your role does not have access to it. Use the buttons below to get back to your workspace."
          icon={<SearchX className="h-5 w-5" />}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link to={profile ? roleHome(profile.role) : "/login"}>
                <Button variant="outline" leftIcon={<ArrowLeft className="h-4 w-4" />}>
                  Back to workspace
                </Button>
              </Link>
              <Link to="/login">
                <Button leftIcon={<GraduationCap className="h-4 w-4" />}>Staff sign in</Button>
              </Link>
            </div>
          }
        />
      </Card>
    </div>
  );
}
