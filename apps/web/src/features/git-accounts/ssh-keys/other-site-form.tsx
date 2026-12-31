import { useId, useState, type RefObject, type SubmitEvent } from "react";
import { gitSiteSchema } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type Props = {
  inputRef: RefObject<HTMLInputElement | null>;
  isPending: boolean;
  onSubmit: (host: string) => void;
};

function OtherSiteForm({ inputRef, isPending, onSubmit }: Props) {
  const id = useId();
  const [address, setAddress] = useState("");
  const [isWrong, setIsWrong] = useState(false);

  const handleSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    const site = gitSiteSchema.safeParse(address);
    setIsWrong(!site.success);
    if (site.success) onSubmit(site.data);
  };

  return (
    <form onSubmit={handleSubmit}>
      <Field data-invalid={isWrong}>
        <FieldLabel htmlFor={id}>Address of the site or a repository link</FieldLabel>
        <div className="flex gap-2">
          <Input
            ref={inputRef}
            id={id}
            value={address}
            placeholder="gitlab.company.com"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={isWrong}
            aria-describedby={isWrong ? `${id}-error` : undefined}
            onChange={(event) => {
              setAddress(event.target.value);
              setIsWrong(false);
            }}
          />
          <Button type="submit" disabled={isPending}>
            Check
          </Button>
        </div>
        {isWrong && <FieldError id={`${id}-error`}>Enter an address like gitlab.company.com.</FieldError>}
      </Field>
    </form>
  );
}

export default OtherSiteForm;
