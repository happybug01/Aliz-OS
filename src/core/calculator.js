export class CalcError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'CalcError';
    this.code = code;
  }
}

function tokenize(input) {
  const tokens = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (ch === ' ' || ch === '\t') {
      i += 1;
      continue;
    }
    if (/[0-9.,]/.test(ch)) {
      let num = '';
      let dots = 0;
      while (i < input.length && /[0-9.,]/.test(input[i])) {
        if (input[i] === '.' || input[i] === ',') dots += 1;
        num += input[i];
        i += 1;
      }
      if (dots > 1) throw new CalcError('ENTREE_INVALIDE', `Nombre invalide : ${num}`);
      const value = Number(num.replace(',', '.'));
      if (!Number.isFinite(value)) throw new CalcError('ENTREE_INVALIDE', `Nombre invalide : ${num}`);
      tokens.push({ type: 'num', value });
      continue;
    }
    if ('+-*/%^()'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }
    throw new CalcError('ENTREE_INVALIDE', `Caractère non autorisé : « ${ch} »`);
  }
  return tokens;
}

function parse(tokens) {
  let pos = 0;
  const peek = () => tokens[pos] || null;
  const eat = () => tokens[pos++];

  function parseExpr() {
    let left = parseTerm();
    while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = eat().value;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm() {
    let left = parseUnary();
    while (peek() && peek().type === 'op' && ['*', '/', '%'].includes(peek().value)) {
      const op = eat().value;
      const right = parseUnary();
      if (op === '*') left = left * right;
      else if (op === '/') {
        if (right === 0) throw new CalcError('DIVISION_PAR_ZERO', 'Division par zéro');
        left = left / right;
      } else {
        if (right === 0) throw new CalcError('DIVISION_PAR_ZERO', 'Modulo par zéro');
        left = left % right;
      }
    }
    return left;
  }

  function parseUnary() {
    if (peek() && peek().type === 'op' && (peek().value === '-' || peek().value === '+')) {
      const op = eat().value;
      const v = parseUnary();
      return op === '-' ? -v : v;
    }
    return parsePower();
  }

  function parsePower() {
    const base = parsePrimary();
    if (peek() && peek().type === 'op' && peek().value === '^') {
      eat();
      const exp = parseUnary();
      const result = Math.pow(base, exp);
      if (!Number.isFinite(result)) throw new CalcError('DEPASSEMENT', 'Résultat trop grand');
      return result;
    }
    return base;
  }

  function parsePrimary() {
    const tok = peek();
    if (!tok) throw new CalcError('ENTREE_INVALIDE', 'Expression incomplète');
    if (tok.type === 'num') {
      eat();
      return tok.value;
    }
    if (tok.type === 'op' && tok.value === '(') {
      eat();
      const v = parseExpr();
      if (!peek() || peek().value !== ')') throw new CalcError('PARENTHESE', 'Parenthèse fermante manquante');
      eat();
      return v;
    }
    throw new CalcError('ENTREE_INVALIDE', `Jeton inattendu : « ${tok.value} »`);
  }

  const result = parseExpr();
  if (pos < tokens.length) throw new CalcError('ENTREE_INVALIDE', 'Expression invalide (trop de jetons)');
  return result;
}

function clean(value) {
  if (!Number.isFinite(value)) throw new CalcError('DEPASSEMENT', 'Résultat non fini');
  return Number.parseFloat(value.toPrecision(12));
}

export function evaluate(expression) {
  if (typeof expression !== 'string' || expression.trim() === '') {
    throw new CalcError('ENTREE_INVALIDE', 'Expression vide');
  }
  const tokens = tokenize(expression);
  if (tokens.length === 0) throw new CalcError('ENTREE_INVALIDE', 'Expression vide');
  return clean(parse(tokens));
}

export function formatResult(value) {
  if (!Number.isFinite(value)) return 'Erreur';
  const rounded = Number.parseFloat(value.toPrecision(12));
  return String(rounded);
}
