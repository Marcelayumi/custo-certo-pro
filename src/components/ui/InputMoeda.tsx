import { forwardRef } from 'react';
import { Input } from './input';
import { cn } from '@/lib/utils';

interface InputMoedaProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  value: number;
  onChange: (valor: number) => void;
}

export const InputMoeda = forwardRef<HTMLInputElement, InputMoedaProps>(
  ({ value, onChange, className, ...props }, ref) => {
    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const rawValue = e.target.value.replace(/[^\d]/g, '');
      const numericValue = parseInt(rawValue, 10) / 100 || 0;
      onChange(numericValue);
    };

    const formattedValue = new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value);

    return (
      <Input
        ref={ref}
        type="text"
        inputMode="numeric"
        value={formattedValue}
        onChange={handleChange}
        className={cn("font-mono", className)}
        {...props}
      />
    );
  }
);

InputMoeda.displayName = 'InputMoeda';
