import { Minus, Plus } from "lucide-react";

function FaqAccordionItem({ item, index, isOpen, onToggle }) {
  const buttonId = `faq-question-${index}`;
  const panelId = `faq-answer-${index}`;

  return (
    <article
      className={`overflow-hidden rounded-2xl border transition-all duration-300 ${
        isOpen
          ? "border-[#008577]/60 bg-[#FFFFFF] shadow-[0_14px_34px_rgba(0,77,64,0.09)]"
          : "border-[#E2E8E5] bg-[#FFFFFF] shadow-xs hover:border-[#008577]/35 hover:shadow-md"
      }`}
    >
      <h3>
        <button
          id={buttonId}
          type="button"
          onClick={onToggle}
          aria-expanded={isOpen}
          aria-controls={panelId}
          className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors sm:px-6 sm:py-5"
        >
          <span className="flex min-w-0 items-center gap-3.5">
            <span
              className={`hidden font-mono text-xs font-extrabold tracking-wider sm:inline-block ${
                isOpen ? "text-[#D4A017]" : "text-[#64748B]/70"
              }`}
            >
              {String(index + 1).padStart(2, "0")}
            </span>
            <span
              className={`text-sm font-extrabold leading-6 transition-colors sm:text-base ${
                isOpen ? "text-[#004D40]" : "text-[#0F172A]"
              }`}
            >
              {item.question}
            </span>
          </span>

          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-all duration-300 ${
              isOpen
                ? "border-[#004D40] bg-[#004D40] text-white shadow-sm"
                : "border-[#E2E8E5] bg-[#F8FAF9] text-[#004D40]"
            }`}
          >
            {isOpen ? (
              <Minus size={17} strokeWidth={2.4} aria-hidden="true" />
            ) : (
              <Plus size={17} strokeWidth={2.4} aria-hidden="true" />
            )}
          </span>
        </button>
      </h3>

      <div
        id={panelId}
        role="region"
        aria-labelledby={buttonId}
        className={`grid transition-all duration-300 ease-out motion-reduce:transition-none ${
          isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden">
          <div className="border-t border-[#E2E8E5]/70 px-5 pb-5 pt-3.5 text-sm leading-6 text-[#64748B] sm:px-6 sm:pl-14 sm:text-[15px] sm:leading-7">
            {item.answer}
          </div>
        </div>
      </div>
    </article>
  );
}

export default FaqAccordionItem;
