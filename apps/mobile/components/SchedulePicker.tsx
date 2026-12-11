import { Platform } from 'react-native';
import { FormChoices } from './FormScrollView';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Button } from './controls';

export function localDate(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export function SchedulePicker({ mode, value, label, onChange, close, minimumDate, maximumDate }: {
  mode: 'date' | 'time'; value: Date; label: string; onChange: (value: string) => void; close: () => void;
  minimumDate?: Date; maximumDate?: Date;
}) {
  return <FormChoices>
    <DateTimePicker mode={mode} value={value} accessibilityLabel={label}
      minimumDate={minimumDate} maximumDate={maximumDate}
      display={Platform.OS === 'ios' ? 'spinner' : 'default'} themeVariant="light"
      onDismiss={close} onValueChange={(_, next) => {
        if (Platform.OS !== 'ios') close();
        onChange(mode === 'date' ? localDate(next) :
          [next.getHours(), next.getMinutes()].map(n => String(n).padStart(2, '0')).join(':'));
      }} />
    {Platform.OS === 'ios' && <Button label="Done" onPress={close} />}
  </FormChoices>;
}
