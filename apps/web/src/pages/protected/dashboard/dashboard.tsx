import ReecentProjectsSection from "./components/recent-projects-section";

function Dashboard() {
  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground text-sm">Manage your development workspace from one place.</p>
      </div>
      <ReecentProjectsSection />
    </div>
  );
}

export default Dashboard;
