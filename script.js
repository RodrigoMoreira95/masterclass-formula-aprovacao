/*
 * Comportamento do site · [nome do cliente]
 *
 * Primeiro vem o rastreamento, o destino do botão e o formulário. Depois, na área de
 * efeitos, entram os blocos do efeitos.md, começando pela base. O script encontra os
 * elementos por atributos data-, nunca por classes.
 */
(() => {
  // [DECIDIR] O destino do botão principal: o link do checkout, do WhatsApp ou da agenda.
  // Enquanto estiver vazio, os botões seguem o href que já têm no HTML.
  const DESTINO = '';

  // [opcional] O endereço que recebe os formulários, num POST em JSON: '/api/formulario', o Worker
  // da planilha e do aviso por e-mail, ou o webhook da ferramenta de e-mail, do Make ou do n8n.
  // Enquanto estiver vazio, o formulário vai direto para a confirmação, em modo de teste, sem guardar nada.
  const FORM_ENDPOINT = '';
  const CONFIRMACAO_URL = 'obrigado.html';

  // Os parâmetros de campanha da URL seguem junto para o destino e para a confirmação
  const PARAMETROS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'src', 'sck'];
  const campanha = () => {
    const atual = new URLSearchParams(location.search);
    const dados = {};
    PARAMETROS.forEach((p) => { if (atual.has(p)) dados[p] = atual.get(p); });
    return dados;
  };
  const comCampanha = (endereco) => {
    const url = new URL(endereco, location.href);
    Object.entries(campanha()).forEach(([p, v]) => url.searchParams.set(p, v));
    return url.toString();
  };

  // ---------------------------------------------------------- rastreamento

  // Os eventos vão para o dataLayer, e o Google Tag Manager repassa para o GA4 e o
  // pixel da Meta. A página não carrega nenhum código de rastreamento direto.
  window.dataLayer = window.dataLayer || [];
  const rastrear = (evento, dados = {}) => window.dataLayer.push({ event: evento, ...dados });

  // Botões com data-evento="destino" levam ao DESTINO, com os parâmetros de campanha
  document.querySelectorAll('[data-evento="destino"]').forEach((botao) => {
    if (DESTINO) botao.href = comCampanha(DESTINO);
  });
  // Todo elemento com data-evento registra o clique, com a seção de origem
  document.querySelectorAll('[data-evento]').forEach((el) => {
    el.addEventListener('click', () => rastrear(el.dataset.evento, { origem: el.dataset.origem }));
  });

  // ------------------------------------------------------------ formulário

  // <form data-form data-origem="hero"> com um input type="email" e um elemento
  // data-form-erro (escondido com hidden) para a mensagem de erro. O e-mail nunca vai no
  // endereço da página: a confirmação recebe só os parâmetros de campanha.
  document.querySelectorAll('[data-form]').forEach((form) => {
    const campo = form.querySelector('input[type="email"]');
    const erro = form.querySelector('[data-form-erro]');
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (campo && !campo.checkValidity()) { campo.reportValidity(); return; }
      form.setAttribute('data-enviando', '');
      if (erro) erro.hidden = true;
      try {
        if (FORM_ENDPOINT) {
          const resposta = await fetch(FORM_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: campo ? campo.value.trim() : '', origem: form.dataset.origem, pagina: location.href.split('?')[0], ...campanha() }),
          });
          if (!resposta.ok) throw new Error('status ' + resposta.status);
        }
        rastrear('lead', { origem: form.dataset.origem });
        location.href = comCampanha(CONFIRMACAO_URL);
      } catch {
        form.removeAttribute('data-enviando');
        if (erro) erro.hidden = false;
      }
    });
  });
})();

/* ===== efeitos ===== */
/* Os blocos do efeitos.md entram aqui, começando pelo bloco da base, cada um entre os marcadores dele */

/* efeito: base */
(() => {
  // A classe js liga o estado inicial dos efeitos. Com o script.js atrasado até a primeira interação,
  // ela entra agora, e a página apareceu pronta até aqui.
  document.documentElement.classList.add('js');
  // Se as bibliotecas de animação não carregarem, o conteúdo escondido para animar aparece mesmo
  // assim. Depois que as fontes carregam, as medidas da rolagem são refeitas.
  const aoCarregar = () => {
    if (!window.gsap) { document.documentElement.classList.remove('js'); return; }
    if (window.ScrollTrigger && document.fonts) document.fonts.ready.then(() => window.ScrollTrigger.refresh());
  };
  if (document.readyState === 'complete') aoCarregar(); else window.addEventListener('load', aoCarregar, { once: true });
  // Com mais de um efeito preso na página, as medidas da rolagem seguem a ordem da página, e não a ordem
  // em que os efeitos foram criados. Sem isso, um efeito preso mais abaixo é medido antes do espaço que o
  // de cima acrescenta, e prende antes da hora.
  if (window.ScrollTrigger) {
    window.ScrollTrigger.addEventListener('refreshInit', () => window.ScrollTrigger.sort((a, b) => {
      if (!a.trigger || !b.trigger || a.trigger === b.trigger) return 0;
      return a.trigger.compareDocumentPosition(b.trigger) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    }));
  }
  // Com os scripts atrasados, o que já está na tela fica no lugar: as entradas da primeira tela
  // terminam na hora, e só o que vem abaixo anima na rolagem. Isso acontece no quadro seguinte, depois
  // dos efeitos que esperam as fontes e antes de a tela ser desenhada.
  if (window.CriativiaAtrasado && window.gsap) {
    requestAnimationFrame(() => {
      const { gsap, ScrollTrigger } = window;
      if (ScrollTrigger) {
        ScrollTrigger.refresh();
        ScrollTrigger.getAll().forEach((st) => {
          if (st.vars.scrub || st.vars.pin || !st.trigger || st.progress > 0 || !st.vars.onEnter) return;
          const r = st.trigger.getBoundingClientRect();
          if (r.top < innerHeight && r.bottom > 0) st.vars.onEnter(st);
        });
      }
      for (let volta = 0; volta < 5; volta++) {
        const andando = gsap.globalTimeline.getChildren(false, true, true).filter((a) => !a.paused() && a.repeat() === 0 && a.progress() < 1);
        if (!andando.length) break;
        andando.forEach((a) => a.progress(1));
      }
    });
  }
})();
/* fim do efeito: base */

/* efeito: rolagem-suave */
(() => {
  const Lenis = window.Lenis;
  if (!Lenis || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // Ajuste: a duração vai de 1 (mais rápida) a 2 (mais lenta e mais cinematográfica)
  const lenis = new Lenis({ duration: 1.2 });
  const { gsap, ScrollTrigger } = window;
  if (gsap && ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((tempo) => lenis.raf(tempo * 1000));
    gsap.ticker.lagSmoothing(0);
  } else {
    const quadro = (tempo) => { lenis.raf(tempo); requestAnimationFrame(quadro); };
    requestAnimationFrame(quadro);
  }
  document.querySelectorAll('a[href^="#"]').forEach((link) => link.addEventListener('click', (ev) => {
    const id = link.getAttribute('href');
    const alvo = id.length > 1 && document.querySelector(id);
    if (!alvo) return;
    ev.preventDefault();
    lenis.scrollTo(alvo);
  }));
  window.lenis = lenis;
})();
/* fim do efeito: rolagem-suave */

/* efeito: entrada-ao-rolar */
(() => {
  const { gsap, ScrollTrigger } = window;
  const blocos = document.querySelectorAll('[data-entra]');
  if (!gsap || !ScrollTrigger || !blocos.length) return;
  gsap.registerPlugin(ScrollTrigger);
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    ScrollTrigger.batch(blocos, {
      start: 'top 80%',
      onEnter: (lote) => gsap.fromTo(lote, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.8, ease: 'expo.out', stagger: 0.08, overwrite: true }),
      onLeaveBack: (lote) => gsap.to(lote, { opacity: 0, y: 14, duration: 0.3, ease: 'power1.in', stagger: 0.03, overwrite: true })
    });
  });
})();
/* fim do efeito: entrada-ao-rolar */

/* efeito: contadores */
(() => {
  const numeros = [...document.querySelectorAll('[data-contador]')];
  if (!numeros.length || !('IntersectionObserver' in window)) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const formatar = (el, v) => {
    const casas = +el.dataset.casas || 0;
    return (el.dataset.prefixo || '') + v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }) + (el.dataset.sufixo || '');
  };
  const contar = (el) => {
    const alvo = parseFloat(el.dataset.contador) || 0;
    const t0 = performance.now();
    cancelAnimationFrame(el._contagem);
    const passo = (t) => {
      const p = Math.min(1, (t - t0) / 1600);
      el.textContent = formatar(el, alvo * (1 - Math.pow(1 - p, 4)));
      if (p < 1) el._contagem = requestAnimationFrame(passo);
    };
    el._contagem = requestAnimationFrame(passo);
  };
  numeros.forEach((el) => {
    // O leitor de tela lê o valor final, e o número animado fica escondido dele
    const leitor = document.createElement('span');
    leitor.className = 'contador-leitor';
    leitor.textContent = el.textContent.trim();
    el.after(leitor);
    el.setAttribute('aria-hidden', 'true');
    el.textContent = formatar(el, 0);
  });
  const ver = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) contar(e.target);
    else if (e.boundingClientRect.top > 0) { cancelAnimationFrame(e.target._contagem); e.target.textContent = formatar(e.target, 0); }
  }), { rootMargin: '0px 0px -20% 0px' });
  numeros.forEach((el) => ver.observe(el));
})();
/* fim do efeito: contadores */

/* efeito: linha-das-etapas */
(() => {
  const { gsap, ScrollTrigger } = window;
  const trilhas = [...document.querySelectorAll('[data-trilha]')];
  if (!trilhas.length) return;
  const NS = 'http://www.w3.org/2000/svg';
  const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Traça o caminho de nó em nó e devolve onde cada nó fica no caminho, de 0 a 1
  const tracar = (trilha, svg) => {
    const base = trilha.getBoundingClientRect();
    const nos = [...trilha.querySelectorAll('[data-trilha-no]')].map((n) => {
      const r = n.getBoundingClientRect();
      return [r.left + r.width / 2 - base.left, r.top + r.height / 2 - base.top];
    });
    if (nos.length < 2) return [];
    let d = 'M ' + nos[0][0] + ' ' + nos[0][1];
    let total = 0;
    const marcas = [0];
    for (let i = 1; i < nos.length; i++) {
      const [x0, y0] = nos[i - 1];
      const [x1, y1] = nos[i];
      d += ' H ' + x1 + ' V ' + y1;
      total += Math.abs(x1 - x0) + Math.abs(y1 - y0);
      marcas.push(total);
    }
    svg.setAttribute('viewBox', '0 0 ' + base.width + ' ' + base.height);
    svg.querySelectorAll('path').forEach((p) => p.setAttribute('d', d));
    return marcas.map((m) => (total ? m / total : 0));
  };
  trilhas.forEach((trilha) => {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('data-trilha-svg', '');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('preserveAspectRatio', 'none');
    ['trilha-guia', 'trilha-linha'].forEach((classe) => {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('class', classe);
      p.setAttribute('data-' + classe, '');
      svg.appendChild(p);
    });
    trilha.prepend(svg);
    const linha = svg.querySelector('[data-trilha-linha]');
    const etapas = [...trilha.querySelectorAll('[data-trilha-etapa]')];
    let marcas = [];
    const acender = (p) => etapas.forEach((e, i) => e.classList.toggle('ativa', p >= (marcas[i] ?? 1) - 0.001));
    if (reduzido || !gsap || !ScrollTrigger) {
      // Parado: a linha inteira e as etapas acesas, retraçada quando o tamanho muda
      const parado = () => { marcas = tracar(trilha, svg); acender(1); };
      parado();
      new ResizeObserver(parado).observe(trilha);
      return;
    }
    gsap.registerPlugin(ScrollTrigger);
    trilha.setAttribute('data-trilha-ligada', '');
    let desenho = null;
    let largura = trilha.clientWidth;
    let espera = 0;
    const montar = () => {
      desenho?.scrollTrigger?.kill(); desenho?.kill();
      marcas = tracar(trilha, svg);
      const comprimento = linha.getTotalLength();
      desenho = gsap.fromTo(linha, { strokeDasharray: comprimento, strokeDashoffset: comprimento }, {
        strokeDashoffset: 0, ease: 'none',
        scrollTrigger: { trigger: trilha, start: 'top 60%', end: 'bottom 60%', scrub: 0.4, onUpdate: (st) => acender(st.progress) }
      });
      acender(desenho.scrollTrigger.progress);
    };
    montar();
    // O caminho muda de forma quando a largura muda, então ele é refeito
    new ResizeObserver(() => {
      if (trilha.clientWidth === largura) return;
      largura = trilha.clientWidth;
      clearTimeout(espera);
      espera = setTimeout(() => { montar(); ScrollTrigger.refresh(); }, 150);
    }).observe(trilha);
    if (document.fonts) document.fonts.ready.then(() => { montar(); ScrollTrigger.refresh(); });
  });
})();
/* fim do efeito: linha-das-etapas */

/* efeito: perguntas-em-sanfona */
(() => {
  const CURVA = 'cubic-bezier(0.16, 1, 0.3, 1)';
  const reduzir = matchMedia('(prefers-reduced-motion: reduce)');
  document.querySelectorAll('[data-sanfona] details').forEach((item) => {
    const pergunta = item.querySelector('summary');
    const resposta = item.querySelector('[data-resposta]');
    if (!pergunta || !resposta) return;
    let anim = null;
    // A página muda de altura, então as medidas da rolagem são refeitas
    const fim = () => { anim = null; if (window.ScrollTrigger) window.ScrollTrigger.refresh(); };
    pergunta.addEventListener('click', (ev) => {
      if (reduzir.matches || !resposta.animate) return;
      ev.preventDefault();
      const fechar = item.open && !item.hasAttribute('data-fechando');
      const de = item.open ? resposta.offsetHeight : 0;
      if (anim) anim.cancel();
      if (fechar) {
        item.setAttribute('data-fechando', '');
        anim = resposta.animate([{ height: de + 'px' }, { height: '0px' }], { duration: 200, easing: CURVA });
        anim.onfinish = () => { item.open = false; item.removeAttribute('data-fechando'); fim(); };
      } else {
        item.removeAttribute('data-fechando');
        item.open = true;
        anim = resposta.animate([{ height: de + 'px' }, { height: resposta.offsetHeight + 'px' }], { duration: 240, easing: CURVA });
        anim.onfinish = fim;
      }
    });
  });
})();
/* fim do efeito: perguntas-em-sanfona */
/* efeito: faixa-de-frases */
(() => {
  const faixas = [...document.querySelectorAll('[data-faixa]')];
  if (!faixas.length) return;
  const montar = (faixa) => {
    const trilho = faixa.querySelector('[data-faixa-trilho]');
    const grupo = trilho && trilho.querySelector('[data-faixa-grupo]');
    if (!grupo) return;
    // Desfaz a montagem anterior, quando a largura da tela muda
    trilho.querySelectorAll('[data-faixa-copia]').forEach((c) => c.remove());
    grupo.querySelectorAll('[data-faixa-repeticao]').forEach((c) => c.remove());
    // Repete as frases até o grupo passar da largura da faixa
    const itens = [...grupo.children];
    let voltas = 0;
    while (grupo.scrollWidth < faixa.clientWidth && voltas < 10) {
      itens.forEach((item) => {
        const copia = item.cloneNode(true);
        copia.setAttribute('data-faixa-repeticao', '');
        copia.setAttribute('aria-hidden', 'true');
        grupo.appendChild(copia);
      });
      voltas++;
    }
    // Um segundo grupo igual, para o loop andar metade do trilho e voltar sem emenda
    const copia = grupo.cloneNode(true);
    copia.setAttribute('data-faixa-copia', '');
    copia.setAttribute('aria-hidden', 'true');
    trilho.appendChild(copia);
    const velocidade = +faixa.dataset.velocidade || 60;
    faixa.style.setProperty('--faixa-duracao', (grupo.offsetWidth / velocidade) + 's');
    faixa.setAttribute('data-pronta', '');
  };
  const iniciar = () => faixas.forEach(montar);
  if (document.fonts) document.fonts.ready.then(iniciar); else iniciar();
  let largura = window.innerWidth;
  window.addEventListener('resize', () => {
    if (window.innerWidth === largura) return;
    largura = window.innerWidth;
    iniciar();
  });
  if ('IntersectionObserver' in window) {
    const ver = new IntersectionObserver((es) => es.forEach((e) => e.target.toggleAttribute('data-pausada', !e.isIntersecting)));
    faixas.forEach((f) => ver.observe(f));
  }
})();
/* fim do efeito: faixa-de-frases */

/* efeito: carrossel-em-leque */
(() => {
  const janela = document.querySelector('[data-ampliar]');
  const foto = janela && janela.querySelector('[data-ampliar-img]');
  const reduzido = matchMedia('(prefers-reduced-motion: reduce)');
  if (janela && foto) {
    janela.querySelector('[data-ampliar-fechar]')?.addEventListener('click', () => janela.close());
    // O clique fora da imagem cai no próprio dialog e fecha a janela
    janela.addEventListener('click', (ev) => { if (ev.target === janela) janela.close(); });
    janela.addEventListener('close', () => { if (window.lenis) window.lenis.start(); });
  }
  const ampliar = (card) => {
    if (!janela || !foto || !janela.showModal) return;
    foto.src = card.dataset.ampliarSrc;
    foto.width = +card.dataset.ampliarLargura || 0;
    foto.height = +card.dataset.ampliarAltura || 0;
    foto.alt = card.querySelector('img')?.alt || card.getAttribute('aria-label') || '';
    // A página de trás para de rolar, também com a rolagem suave
    if (window.lenis) window.lenis.stop();
    janela.showModal();
  };
  document.querySelectorAll('[data-carrossel]').forEach((carrossel) => {
    const cards = [...carrossel.querySelectorAll('[data-carrossel-card]')];
    const n = cards.length;
    if (!n) return;
    const metade = Math.floor(n / 2);
    let atual = Math.max(0, cards.findIndex((c) => parseFloat(c.style.getPropertyValue('--d')) === 0));
    // Coloca cada card na distância dele até o do meio, dando a volta pelo outro lado quando passa do fim
    const posicionar = () => cards.forEach((card, i) => {
      let d = (((i - atual) % n) + n) % n;
      if (d > metade) d -= n;
      const antes = parseFloat(card.style.getPropertyValue('--d')) || 0;
      if (Math.abs(d - antes) > metade) {
        card.setAttribute('data-carrossel-salto', '');
        requestAnimationFrame(() => requestAnimationFrame(() => card.removeAttribute('data-carrossel-salto')));
      }
      card.style.setProperty('--d', d);
      card.style.setProperty('--a', Math.abs(d));
      card.toggleAttribute('data-carrossel-longe', Math.abs(d) > 2);
    });
    const ir = (i) => { atual = ((i % n) + n) % n; posicionar(); };
    // O giro automático: só na tela, sem o mouse ou o foco em cima, e nunca depois de a pessoa mexer no leque
    let relogio = 0, visivel = false, emCima = false, parado = false;
    const tocar = () => {
      clearInterval(relogio);
      if (parado || emCima || !visivel || reduzido.matches || janela?.open) return;
      relogio = setInterval(() => ir(atual + 1), 4000);
    };
    const parar = () => { parado = true; tocar(); };
    new IntersectionObserver(([e]) => { visivel = e.isIntersecting; tocar(); }, { threshold: 0.4 }).observe(carrossel);
    carrossel.addEventListener('pointerenter', () => { emCima = true; tocar(); });
    carrossel.addEventListener('pointerleave', () => { emCima = false; tocar(); });
    carrossel.addEventListener('focusin', () => { emCima = true; tocar(); });
    carrossel.addEventListener('focusout', () => { emCima = false; tocar(); });
    carrossel.querySelector('[data-carrossel-anterior]')?.addEventListener('click', () => { parar(); ir(atual - 1); });
    carrossel.querySelector('[data-carrossel-proximo]')?.addEventListener('click', () => { parar(); ir(atual + 1); });
    carrossel.addEventListener('keydown', (ev) => {
      if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
      ev.preventDefault();
      parar();
      ir(atual + (ev.key === 'ArrowRight' ? 1 : -1));
    });
    // O arrasto para o lado troca o card; o arrasto não conta como clique
    const palco = carrossel.querySelector('[data-carrossel-palco]');
    let x0 = null, arrastou = false;
    // Sem isso, o navegador começa a arrastar a imagem e cancela o gesto
    palco?.addEventListener('dragstart', (ev) => ev.preventDefault());
    palco?.addEventListener('pointerdown', (ev) => { x0 = ev.clientX; arrastou = false; });
    palco?.addEventListener('pointerup', (ev) => {
      if (x0 === null) return;
      const dx = ev.clientX - x0;
      x0 = null;
      if (Math.abs(dx) < 40) return;
      arrastou = true;
      parar();
      ir(atual + (dx < 0 ? 1 : -1));
    });
    cards.forEach((card, i) => card.addEventListener('click', () => {
      if (arrastou) { arrastou = false; return; }
      parar();
      ir(i);
      ampliar(card);
    }));
    janela?.addEventListener('close', tocar);
    posicionar();
    tocar();
  });
})();
/* fim do efeito: carrossel-em-leque */
/* ===== fim dos efeitos ===== */
