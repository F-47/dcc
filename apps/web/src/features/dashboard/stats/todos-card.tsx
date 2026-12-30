import { ListTodo } from "lucide-react";
import type { TStats } from "@deveye/shared";
import { formatDate } from "@/utils/date";
import StatCard from "./stat-card";
import StatList from "./stat-list";

type Props = {
  todos: TStats["todos"];
};

function TodosCard({ todos: { doneThisWeek, overdue } }: Props) {
  const rows = overdue.items.map((todo) => ({
    key: todo.id,
    to: `/projects/${todo.projectId}/todos`,
    title: todo.title,
    detail: `${todo.projectName} · due ${formatDate(todo.dueDate, "calendarDay")}`,
  }));

  return (
    <StatCard title="Todos" icon={ListTodo}>
      <p className="text-sm">
        <span className="text-3xl font-semibold tabular-nums">{doneThisWeek}</span>{" "}
        <span className="text-muted-foreground">done this week</span>
      </p>
      <div className="space-y-1">
        <h4 className="text-muted-foreground text-xs font-medium uppercase">Overdue</h4>
        <StatList rows={rows} total={overdue.total} empty="No overdue todos 🎉" />
      </div>
    </StatCard>
  );
}

export default TodosCard;
