import { SERVICE_LETTER } from './services.js'

const MIN = 60_000
const now = Date.now()
const ago = (min) => now - min * MIN

const CLIENT_NAMES = [
  'Анна К.', 'Борис М.', 'Вера Л.', 'Григорий С.', 'Дарья Н.',
  'Егор П.', 'Жанна Т.', 'Илья В.', 'Ксения Р.', 'Лев Д.',
  'Мария К.', 'Никита О.', 'Ольга Ш.', 'Павел Ж.', 'Руслан А.',
  'Светлана Е.', 'Тимур Г.', 'Ульяна И.', 'Фёдор Б.', 'Элина У.',
]

let clientSeq = 0
function clientName() {
  const name = CLIENT_NAMES[clientSeq % CLIENT_NAMES.length]
  clientSeq += 1
  return name
}

function ticket({ id, ticketNumber, serviceCode, status, createdMinAgo, calledMinAgo, servedMinAgo, completedMinAgo, windowId = null, result = null, name = null }) {
  const createdAt = ago(createdMinAgo)
  return {
    id,
    ticketNumber,
    serviceCode,
    status,
    clientName: name ?? clientName(),
    createdAt,
    calledAt: calledMinAgo != null ? ago(calledMinAgo) : null,
    servedAt: servedMinAgo != null ? ago(servedMinAgo) : null,
    completedAt: completedMinAgo != null ? ago(completedMinAgo) : null,
    windowId,
    result,
  }
}

export function createInitialState() {
  const tickets = [
    // Активные на окнах
    ticket({ id: 't1', ticketNumber: 'B-118', serviceCode: 'CREDITS', status: 'SERVING', createdMinAgo: 34, calledMinAgo: 7, servedMinAgo: 5, windowId: 'W1', name: 'Мария К.' }),
    ticket({ id: 't2', ticketNumber: 'F-087', serviceCode: 'PAYMENTS', status: 'CALLED', createdMinAgo: 19, calledMinAgo: 2, windowId: 'W2', name: 'Дмитрий С.' }),

    // Очередь REGISTERED
    ticket({ id: 't3', ticketNumber: 'A-102', serviceCode: 'DEPOSITS', status: 'REGISTERED', createdMinAgo: 24 }),
    ticket({ id: 't4', ticketNumber: 'A-110', serviceCode: 'DEPOSITS', status: 'REGISTERED', createdMinAgo: 11 }),
    ticket({ id: 't5', ticketNumber: 'B-121', serviceCode: 'CREDITS', status: 'REGISTERED', createdMinAgo: 16 }),
    ticket({ id: 't6', ticketNumber: 'C-076', serviceCode: 'CARDS', status: 'REGISTERED', createdMinAgo: 21 }),
    ticket({ id: 't7', ticketNumber: 'C-081', serviceCode: 'CARDS', status: 'REGISTERED', createdMinAgo: 9 }),
    ticket({ id: 't8', ticketNumber: 'D-041', serviceCode: 'MORTGAGE', status: 'REGISTERED', createdMinAgo: 28 }),
    ticket({ id: 't9', ticketNumber: 'E-023', serviceCode: 'SAFE_BOXES', status: 'REGISTERED', createdMinAgo: 14 }),
    ticket({ id: 't10', ticketNumber: 'F-090', serviceCode: 'PAYMENTS', status: 'REGISTERED', createdMinAgo: 6 }),
    ticket({ id: 't11', ticketNumber: 'F-095', serviceCode: 'PAYMENTS', status: 'REGISTERED', createdMinAgo: 3 }),
    ticket({ id: 't12', ticketNumber: 'G-058', serviceCode: 'CASH', status: 'REGISTERED', createdMinAgo: 17 }),
    ticket({ id: 't13', ticketNumber: 'G-061', serviceCode: 'CASH', status: 'REGISTERED', createdMinAgo: 8 }),
    ticket({ id: 't14', ticketNumber: 'H-033', serviceCode: 'TRANSFERS', status: 'REGISTERED', createdMinAgo: 12 }),
    ticket({ id: 't15', ticketNumber: 'I-012', serviceCode: 'EXCHANGE', status: 'REGISTERED', createdMinAgo: 5 }),

    // Завершённые сегодня
    ticket({ id: 't16', ticketNumber: 'A-099', serviceCode: 'DEPOSITS', status: 'COMPLETED', createdMinAgo: 52, calledMinAgo: 40, servedMinAgo: 38, completedMinAgo: 30, windowId: 'W3', result: 'SUCCESS' }),
    ticket({ id: 't17', ticketNumber: 'C-070', serviceCode: 'CARDS', status: 'COMPLETED', createdMinAgo: 61, calledMinAgo: 49, servedMinAgo: 47, completedMinAgo: 37, windowId: 'W1', result: 'SUCCESS' }),
    ticket({ id: 't18', ticketNumber: 'F-082', serviceCode: 'PAYMENTS', status: 'COMPLETED', createdMinAgo: 44, calledMinAgo: 35, servedMinAgo: 33, completedMinAgo: 26, windowId: 'W2', result: 'SUCCESS' }),
    ticket({ id: 't19', ticketNumber: 'G-055', serviceCode: 'CASH', status: 'COMPLETED', createdMinAgo: 70, calledMinAgo: 58, servedMinAgo: 56, completedMinAgo: 47, windowId: 'W3', result: 'SUCCESS' }),
    ticket({ id: 't20', ticketNumber: 'H-029', serviceCode: 'TRANSFERS', status: 'COMPLETED', createdMinAgo: 55, calledMinAgo: 44, servedMinAgo: 42, completedMinAgo: 34, windowId: 'W1', result: 'ERROR', name: 'Павел Ж.' }),
    ticket({ id: 't21', ticketNumber: 'I-009', serviceCode: 'EXCHANGE', status: 'COMPLETED', createdMinAgo: 38, calledMinAgo: 30, servedMinAgo: 28, completedMinAgo: 22, windowId: 'W2', result: 'SUCCESS' }),
    ticket({ id: 't22', ticketNumber: 'B-112', serviceCode: 'CREDITS', status: 'COMPLETED', createdMinAgo: 48, calledMinAgo: 36, servedMinAgo: 34, completedMinAgo: 22, windowId: 'W3', result: 'SUCCESS' }),
    ticket({ id: 't23', ticketNumber: 'D-038', serviceCode: 'MORTGAGE', status: 'COMPLETED', createdMinAgo: 80, calledMinAgo: 62, servedMinAgo: 58, completedMinAgo: 38, windowId: 'W1', result: 'SUCCESS' }),
  ]

  return {
    windows: [
      { id: 'W1', number: 1, name: 'Окно 1', operator: 'Анна Ковалёва', occupiedBy: 'Анна Ковалёва', status: 'BUSY', services: null },
      { id: 'W2', number: 2, name: 'Окно 2', operator: 'Игорь Смирнов', occupiedBy: 'Игорь Смирнов', status: 'BUSY', services: null },
      { id: 'W3', number: 3, name: 'Окно 3', operator: null, occupiedBy: null, status: 'FREE', services: null },
      { id: 'W4', number: 4, name: 'Окно 4', operator: 'Сергей Лебедев', occupiedBy: 'Сергей Лебедев', status: 'BREAK', services: null },
    ],
    tickets,
    events: [
      { id: 'e1', time: ago(2), type: 'call', text: 'Талон F-087 вызван на окно 2', tone: 'info' },
      { id: 'e2', time: ago(5), type: 'complete', text: 'Талон I-009 завершён на окне 2', tone: 'free' },
      { id: 'e3', time: ago(8), type: 'registration', text: 'Зарегистрирован талон I-012 (Обмен валюты)', tone: 'neutral' },
      { id: 'e4', time: ago(11), type: 'start', text: 'Начато обслуживание B-118 на окне 1', tone: 'busy' },
      { id: 'e5', time: ago(14), type: 'registration', text: 'Зарегистрирован талон G-061 (Наличные)', tone: 'neutral' },
      { id: 'e6', time: ago(17), type: 'error', text: 'Талон H-029 завершён с ошибкой на окне 1', tone: 'error' },
    ],
    counters: {
      DEPOSITS: 111, CREDITS: 122, CARDS: 82, MORTGAGE: 42,
      SAFE_BOXES: 24, PAYMENTS: 96, CASH: 62, TRANSFERS: 34, EXCHANGE: 13,
    },
    ticketSeq: 100,
    eventSeq: 100,
  }
}

export { SERVICE_LETTER }
