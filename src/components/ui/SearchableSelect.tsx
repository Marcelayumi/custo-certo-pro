import { useMemo, useState, type ReactNode } from 'react';
import { Check, ChevronsUpDown, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export type SearchableSelectOption = {
  value: string;
  /** Texto usado na filtragem e como valor exibido quando selecionado. */
  label: string;
  /** Conteúdo opcional mais rico na lista. */
  content?: ReactNode;
  keywords?: string;
};

type SearchableSelectProps = {
  value: string;
  onValueChange: (value: string) => void;
  options: SearchableSelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
};

/**
 * Select com busca por digitação (cmdk).
 * Consistente com placeholders "Buscar …" do CustoCerto.
 */
export function SearchableSelect({
  value,
  onValueChange,
  options,
  placeholder = 'Buscar...',
  searchPlaceholder,
  emptyMessage = 'Nenhum resultado encontrado.',
  disabled = false,
  className,
  triggerClassName,
}: SearchableSelectProps) {
  const [aberto, setAberto] = useState(false);

  const selecionado = useMemo(
    () => options.find((opcao) => opcao.value === value),
    [options, value],
  );

  const placeholderBusca = searchPlaceholder ?? placeholder;

  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={aberto}
          disabled={disabled}
          className={cn(
            'h-10 w-full justify-between bg-background font-normal hover:bg-background',
            !selecionado && 'text-muted-foreground',
            triggerClassName,
            className,
          )}
        >
          <span className="flex min-w-0 flex-1 items-center gap-2 truncate text-left">
            <Search className="h-4 w-4 shrink-0 opacity-50" />
            <span className="truncate">{selecionado?.label ?? placeholder}</span>
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[var(--radix-popover-trigger-width)] p-0 bg-popover border shadow-lg z-50"
        align="start"
        onOpenAutoFocus={(event) => {
          // cmdk foca o input automaticamente; evita foco no trigger.
          event.preventDefault();
          const input = (event.currentTarget as HTMLElement | null)?.querySelector('input');
          input?.focus();
        }}
      >
        <Command>
          <CommandInput placeholder={placeholderBusca} />
          <CommandList className="max-h-60">
            <CommandEmpty>{emptyMessage}</CommandEmpty>
            <CommandGroup>
              {options.map((opcao) => (
                <CommandItem
                  key={opcao.value}
                  value={`${opcao.label} ${opcao.keywords ?? ''}`}
                  onSelect={() => {
                    onValueChange(opcao.value);
                    setAberto(false);
                  }}
                >
                  <Check
                    className={cn(
                      'mr-2 h-4 w-4 shrink-0',
                      value === opcao.value ? 'opacity-100' : 'opacity-0',
                    )}
                  />
                  <span className="min-w-0 flex-1 truncate">
                    {opcao.content ?? opcao.label}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
