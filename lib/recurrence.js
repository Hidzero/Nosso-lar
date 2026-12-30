function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateRecurrence(recurrence, dueDate) {
  if (recurrence == null) return null;
  if (!recurrence || typeof recurrence !== "object" || Array.isArray(recurrence)) {
    return "A configuração de repetição é inválida.";
  }
  if (!dueDate) return "Defina o primeiro prazo da tarefa recorrente.";
  if (!["interval", "weekdays"].includes(recurrence.type)) {
    return "Escolha um tipo de repetição válido.";
  }
  if (recurrence.until && (!isValidDate(recurrence.until) || recurrence.until < dueDate)) {
    return "A data final da repetição deve ser igual ou posterior ao primeiro prazo.";
  }
  if (recurrence.type === "interval") {
    if (!Number.isInteger(recurrence.intervalDays) || recurrence.intervalDays < 1 || recurrence.intervalDays > 365) {
      return "O intervalo precisa ser de 1 a 365 dias.";
    }
    if (recurrence.weekdays?.length) return "Remova os dias da semana para usar intervalo em dias.";
    return null;
  }
  if (!Array.isArray(recurrence.weekdays) || recurrence.weekdays.length < 1 || recurrence.weekdays.length > 7) {
    return "Selecione pelo menos um dia da semana.";
  }
  if (recurrence.weekdays.some((day) => !Number.isInteger(day) || day < 0 || day > 6)
    || new Set(recurrence.weekdays).size !== recurrence.weekdays.length) {
    return "Os dias da semana selecionados são inválidos.";
  }
  if (recurrence.intervalDays != null) return "Remova o intervalo em dias para usar dias da semana.";
  return null;
}

export function nextDueDate(dueDate, recurrence) {
  if (!recurrence || !dueDate) return null;
  const [year, month, day] = dueDate.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day));

  if (recurrence.type === "interval") {
    next.setUTCDate(next.getUTCDate() + recurrence.intervalDays);
  } else {
    for (let offset = 1; offset <= 7; offset += 1) {
      const candidate = new Date(next);
      candidate.setUTCDate(candidate.getUTCDate() + offset);
      if (recurrence.weekdays.includes(candidate.getUTCDay())) {
        next.setTime(candidate.getTime());
        break;
      }
    }
  }

  const value = next.toISOString().slice(0, 10);
  return recurrence.until && value > recurrence.until ? null : value;
}
