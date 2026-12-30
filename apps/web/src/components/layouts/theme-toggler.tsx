import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import WithTooltip from "@/components/with-tooltip";
import { useTheme } from "@/hooks/use-theme";

function ThemeToggler() {
  const { setTheme } = useTheme();

  return (
    <DropdownMenu>
      <WithTooltip label="Theme">
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="xs">
              <Sun className="size-3.5 dark:hidden" />
              <Moon className="hidden size-3.5 dark:block" />
              <span className="sr-only @2xl:not-sr-only">Theme</span>
            </Button>
          }
        />
      </WithTooltip>
      <DropdownMenuContent side="top" align="end">
        <DropdownMenuItem onClick={() => setTheme("light")}>Light</DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("dark")}>Dark</DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("system")}>System</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default ThemeToggler;
