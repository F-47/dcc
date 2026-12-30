import { AI_USAGE_DAYS } from "@deveye/shared";
import { Button } from "@/components/ui/button";

type Props = {
  days: number;
  onChange: (days: number) => void;
};

function UsageDaysSwitch({ days, onChange }: Props) {
  return (
    <div className="flex items-center gap-1">
      {AI_USAGE_DAYS.map((option) => (
        <Button
          key={option}
          size="sm"
          variant={option === days ? "secondary" : "ghost"}
          onClick={() => onChange(option)}
        >
          {option === 1 ? "Today" : `${option} days`}
        </Button>
      ))}
    </div>
  );
}

export default UsageDaysSwitch;
