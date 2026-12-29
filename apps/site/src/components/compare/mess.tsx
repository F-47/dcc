import { cn } from "cn";
import type { ReactNode } from "react";

type WindowProps = { title: string; place: string; children: ReactNode; isNote?: boolean };

function MessyWindow({ title, place, children, isNote }: WindowProps) {
  return (
    <div
      className={cn(
        "border-line bg-page absolute overflow-hidden rounded-lg border text-[0.7rem] shadow-2xl sm:text-xs lg:text-sm",
        isNote && "text-page border-transparent bg-[#f4efe2]",
        place,
      )}
    >
      <p className={cn("bg-raised px-3 py-1.5 font-medium", isNote && "bg-[#e4ddcb]")}>{title}</p>
      <pre className="px-4 py-3 font-mono leading-relaxed">{children}</pre>
    </div>
  );
}

const bad = "text-bad";

function Mess() {
  return (
    <>
      <MessyWindow title="storefront" place="top-[4%] left-[2%] -rotate-6">
        {"$ pnpm dev\n\n  VITE ready in 312 ms\n  http://localhost:5173/"}
      </MessyWindow>
      <MessyWindow title="bookings-api" place="top-[18%] left-[16%] rotate-5 sm:top-[5%] sm:left-[64%]">
        {"$ npm run start:dev\n\n"}
        <span className={bad}>Error: listen EADDRINUSE</span>
        {"\naddress already in use :::3000"}
      </MessyWindow>
      <MessyWindow title="storefront (2)" place="top-[34%] left-[3%] rotate-3 sm:top-[11%] sm:left-[25%]">
        {"$ git status\nOn branch feat/cart-drawer\nYour branch is ahead by "}
        <span className={bad}>7 commits</span>
        {".\n\n  "}
        <span className={bad}>modified: src/cart.ts</span>
      </MessyWindow>
      <MessyWindow title="AI tool" place="top-[52%] left-[30%] rotate-5 sm:top-[42%] sm:left-[5%]">
        {"May I edit src/cart.ts?\n\n  1. Yes\n  2. No\n\n"}
        <span className="text-wait">waiting for 23 minutes</span>
      </MessyWindow>
      <MessyWindow title="logs" place="max-sm:hidden sm:top-[50%] sm:left-[29%] -rotate-4">
        {"GET  /bookings      200  12ms\nPOST /bookings      201  31ms\nGET  /bookings/482  "}
        <span className={bad}>404</span>
        {"  3ms\nGET  /rooms         200  8ms\nGET  /bookings      200  11ms"}
      </MessyWindow>
      <MessyWindow title="recipe-box" place="top-[82%] left-[4%] -rotate-4 sm:top-[80%] sm:left-[14%]">
        {"$ pnpm dev\n  http://localhost:3001/"}
      </MessyWindow>
      <MessyWindow title="AI tool (2)" place="max-sm:hidden sm:top-[67%] sm:left-[63%] rotate-4">
        {"Done. 14 files changed.\n\nfinished an hour ago"}
      </MessyWindow>
      <MessyWindow title="notes.txt" isNote place="top-[69%] left-[8%] -rotate-7 sm:top-[37%] sm:left-[70%]">
        {"- push the cart branch!!\n- which port was the api?\n- work email, not personal"}
      </MessyWindow>
    </>
  );
}

export default Mess;
