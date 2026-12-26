// Mola que chega sem passar do ponto. A conta é exata para qualquer intervalo
// de tempo, então ela pode mudar de destino no meio, sem perder a velocidade.
export class Spring {
  velocity = 0;
  to: number;

  // `response` é o tempo aproximado da chegada, em segundos.
  constructor(
    public x: number,
    private readonly response: number,
  ) {
    this.to = x;
  }

  step(dt: number) {
    const w = (2 * Math.PI) / this.response;
    const d = this.x - this.to;
    const c = this.velocity + w * d;
    const fade = Math.exp(-w * dt);
    this.x = this.to + (d + c * dt) * fade;
    this.velocity = (this.velocity - w * c * dt) * fade;
    if (Math.abs(this.x - this.to) < 3e-4 && Math.abs(this.velocity) < 3e-3) {
      this.set(this.to);
    }
  }

  set(x: number) {
    this.x = x;
    this.to = x;
    this.velocity = 0;
  }

  get resting() {
    return this.x === this.to && this.velocity === 0;
  }
}

// Quanto o dedo ainda andaria depois de soltar, como na rolagem do iOS.
export const project = (velocity: number, rate = 0.995) =>
  ((velocity / 1000) * rate) / (1 - rate);

// Resistência ao puxar além do limite.
export const rubber = (over: number, size: number) =>
  (over * size * 0.55) / (size + 0.55 * Math.abs(over));
