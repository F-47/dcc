import { useHighlightedLines } from "@/hooks/use-highlighted-lines";

type Props = {
  text: string;
};

function SkillText({ text }: Props) {
  const lines = useHighlightedLines(text, "SKILL.md");

  return (
    <pre className="p-4 font-mono text-xs leading-5 whitespace-pre-wrap">
      {lines.map((tokens, index) => (
        <div key={index} className="min-h-5">
          {tokens.map((token, tokenIndex) => (
            <span key={tokenIndex} className="text-(--shiki-light) dark:text-(--shiki-dark)" style={token.style}>
              {token.content}
            </span>
          ))}
        </div>
      ))}
    </pre>
  );
}

export default SkillText;
