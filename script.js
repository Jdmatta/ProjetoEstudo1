/*
  script.js — Comportamento do Restaurante Aurum
  ================================================
  JavaScript (JS) é a linguagem de programação que roda no navegador.
  Enquanto o HTML é a estrutura e o CSS é a aparência, o JS é o COMPORTAMENTO:
  o que acontece quando o usuário clica, rola, preenche formulários, etc.

  Estrutura deste arquivo:
  1. Utilitários e helpers
  2. Loading screen
  3. Cursor personalizado
  4. Header e navegação
  5. Barra de progresso de scroll
  6. Botão voltar ao topo
  7. Animações por Intersection Observer
  8. Parallax do hero
  9. Filtro do cardápio
  10. Toast notifications
  11. Banner LGPD
  12. Formulário de contato + segurança
  13. Inicialização (ponto de entrada)

  SEGURANÇA — DDoS (Distributed Denial of Service):
  ===================================================
  Um ataque DDoS sobrecarrega o servidor com milhões de requisições simultâneas,
  derrubando o site para usuários legítimos.
  PROTEÇÃO via código JavaScript do cliente (front-end) NÃO É POSSÍVEL.
  O ataque acontece no nível de rede/servidor — antes mesmo do JS ser executado.
  Soluções reais:
  - Cloudflare (serviço gratuito de CDN com proteção DDoS)
  - Rate limiting no servidor (ex: nginx, Vercel, AWS Shield)
  - CAPTCHAs em formulários (evitam bots de envio)
  O que PODEMOS fazer no front-end: validar formulários, honeypot, rate limiting
  de envios (limitar quantas vezes o formulário pode ser enviado por minuto).
*/

'use strict';
/*
  'use strict' ativa o modo estrito do JavaScript.
  Isso:
  - Proíbe variáveis não declaradas (evita erros silenciosos)
  - Proíbe alguns comportamentos perigosos/confusos do JS antigo
  - É boa prática em todo código JS moderno
*/

/* ============================================================
   1. UTILITÁRIOS E HELPERS
   ============================================================
   Funções pequenas e reutilizáveis em várias partes do código.
*/

/**
 * Seleciona um elemento do DOM pelo seletor CSS.
 * Atalho para document.querySelector — economiza digitação.
 * @param {string} seletor - ex: '#btn-topo', '.nav-link', 'section'
 * @returns {Element|null}
 */
function qs(seletor) {
  return document.querySelector(seletor);
}

/**
 * Seleciona TODOS os elementos que correspondem ao seletor.
 * Retorna um Array verdadeiro (não NodeList) para usar .forEach, .map, etc.
 * @param {string} seletor
 * @returns {Element[]}
 */
function qsAll(seletor) {
  return Array.from(document.querySelectorAll(seletor));
}

/**
 * Sanitiza texto do usuário para exibição segura no DOM.
 * Substitui caracteres especiais HTML por suas entidades codificadas.
 * Isso previne XSS (Cross-Site Scripting): um ataque onde o invasor injeta
 * código HTML/JavaScript malicioso via campos de formulário.
 *
 * Exemplo de ataque sem sanitização:
 *   Usuário digita: <script>document.cookie = 'hackeado'</script>
 *   Sem sanitizar: o script EXECUTA no browser da vítima
 *   Com sanitizar: aparece como texto literal, sem executar
 *
 * @param {string} texto - texto bruto do usuário
 * @returns {string} texto seguro para exibição
 */
function sanitizarTexto(texto) {
  const mapa = {
    '&': '&amp;',    // & deve vir PRIMEIRO para não converter os outros novamente
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#x27;',
    '/': '&#x2F;',
  };
  return String(texto).replace(/[&<>"'/]/g, (char) => mapa[char]);
}

/* ============================================================
   2. LOADING SCREEN — Tela de Carregamento
   ============================================================
   O evento 'DOMContentLoaded' dispara quando o HTML foi lido e processado.
   O evento 'load' dispara quando TODOS os recursos (imagens, CSS) carregaram.
   Usamos 'load' para remover o loading — garante que o site está pronto.
*/
function iniciarLoadingScreen() {
  const loadingScreen = qs('#loading-screen');

  if (!loadingScreen) return; // defesa: sai se o elemento não existir

  /*
    window.addEventListener('load', callback) — executa quando tudo carregou.
    'load' é diferente de 'DOMContentLoaded':
    - DOMContentLoaded: HTML processado, mas imagens ainda carregando
    - load: TUDO carregado (HTML + CSS + imagens + fontes)
  */
  window.addEventListener('load', () => {
    /*
      Pequeno delay para que a animação de loading apareça por pelo menos 1 segundo.
      Mesmo em conexões muito rápidas, queremos mostrar a tela de boas-vindas.
      setTimeout(função, milissegundos) executa a função após o delay.
    */
    const tempoMinimo = 1200; // 1.2 segundos mínimo de loading screen
    const iniciou = performance.now(); // momento em que o load terminou
    const tempoRestante = Math.max(0, tempoMinimo - iniciou);

    setTimeout(() => {
      // Adiciona classe 'saindo' para disparar a transição CSS de fade-out
      loadingScreen.classList.add('saindo');

      /*
        Após a transição CSS terminar (0.8s, definido no CSS), removemos
        o elemento completamente para ele não bloquear cliques na página.
        transitionend dispara quando uma transição CSS termina.
      */
      loadingScreen.addEventListener('transitionend', () => {
        loadingScreen.remove();
        // Dispara animações do hero após o loading sumir
        dispararAnimacoesHero();
      }, { once: true }); // { once: true } remove o listener após executar uma vez
    }, tempoRestante);
  });
}

/* ============================================================
   3. CURSOR PERSONALIZADO
   ============================================================
   Capturamos o movimento do mouse e movemos nosso cursor div.
   Dois elementos com velocidades levemente diferentes criam
   o efeito de "arrasto" — parece mais orgânico e elegante.
*/
function iniciarCursor() {
  const cursor = qs('#cursor');
  const circulo = qs('.cursor-circulo');
  const ponto = qs('.cursor-ponto');

  if (!cursor || !circulo || !ponto) return;

  /*
    matchMedia verifica uma media query CSS.
    'pointer: coarse' = dispositivo de toque (dedo, caneta) — sem cursor
    'pointer: fine'   = mouse — cursor preciso
    Em touch devices, não precisamos do cursor customizado.
  */
  if (window.matchMedia('(pointer: coarse)').matches) {
    cursor.style.display = 'none';
    document.body.style.cursor = 'auto';
    return; // sai da função — não instala o cursor em touch
  }

  // Posição atual do cursor (atualizada no mousemove)
  let mouseX = -100;
  let mouseY = -100;

  /*
    mousemove dispara continuamente enquanto o mouse se move.
    e.clientX e e.clientY são as coordenadas em relação à janela (viewport).
  */
  document.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;

    // Move o cursor inteiro com transform (mais eficiente que top/left)
    // translate(X, Y) posiciona o elemento — mais performático que mudar top/left
    cursor.style.transform = `translate(${mouseX}px, ${mouseY}px)`;
  });

  /*
    Efeito de hover nos links e botões:
    Quando o cursor está sobre um elemento interativo, o círculo aumenta.
    querySelectorAll retorna todos os links, botões e inputs da página.
  */
  const elementosInterativos = qsAll('a, button, .filtro-btn, .card-prato');

  elementosInterativos.forEach((el) => {
    el.addEventListener('mouseenter', () => cursor.classList.add('hover'));
    el.addEventListener('mouseleave', () => cursor.classList.remove('hover'));
  });

  /*
    mousedown/mouseup: clique visual — o cursor "espreme" ao clicar
  */
  document.addEventListener('mousedown', () => {
    circulo.style.transform = 'translate(-50%, -50%) scale(0.8)';
    ponto.style.transform = 'translate(-50%, -50%) scale(1.5)';
  });

  document.addEventListener('mouseup', () => {
    circulo.style.transform = 'translate(-50%, -50%) scale(1)';
    ponto.style.transform = 'translate(-50%, -50%) scale(1)';
  });
}

/* ============================================================
   4. HEADER E NAVEGAÇÃO
   ============================================================
*/
function iniciarNavegacao() {
  const header = qs('#header');
  const navLinks = qsAll('.nav-link');
  const btnMenu = qs('#btn-menu');
  const navLista = qs('.nav-lista');

  if (!header) return;

  // --- Navegação suave entre seções ---
  navLinks.forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault(); // impede o comportamento padrão do link (scroll imediato)

      const secaoId = link.getAttribute('href').replace('#', '');
      const secao = qs(`#${secaoId}`);

      if (secao) {
        // scrollIntoView rola a página até o elemento ficar visível
        secao.scrollIntoView({ behavior: 'smooth', block: 'start' });

        // Fecha o menu mobile se estiver aberto
        fecharMenuMobile(navLista, btnMenu);
      }

      // Atualiza link ativo
      navLinks.forEach((l) => l.classList.remove('ativo'));
      link.classList.add('ativo');
    });
  });

  // --- Menu hambúrguer (mobile) ---
  if (btnMenu) {
    btnMenu.addEventListener('click', () => {
      const estaAberto = navLista.classList.contains('aberta');

      if (estaAberto) {
        fecharMenuMobile(navLista, btnMenu);
      } else {
        navLista.classList.add('aberta');
        btnMenu.classList.add('aberto');
        btnMenu.setAttribute('aria-expanded', 'true');
        // Impede scroll da página quando menu está aberto
        document.body.style.overflow = 'hidden';
      }
    });

    // Fecha o menu ao clicar fora dele
    document.addEventListener('click', (e) => {
      if (!header.contains(e.target) && navLista.classList.contains('aberta')) {
        fecharMenuMobile(navLista, btnMenu);
      }
    });
  }

  // --- Atualiza link ativo conforme scroll (Intersection Observer por seção) ---
  const secoes = qsAll('section[id]');

  /*
    IntersectionObserver para detectar qual seção está visível.
    rootMargin: '-50% 0px -50% 0px' significa que o "gatilho" é o meio da tela.
    Quando o meio da tela entra em uma seção, ela é marcada como ativa.
  */
  const observadorSecoes = new IntersectionObserver(
    (entradas) => {
      entradas.forEach((entrada) => {
        if (entrada.isIntersecting) {
          const id = entrada.target.id;

          navLinks.forEach((link) => {
            link.classList.remove('ativo');
            if (link.getAttribute('data-secao') === id) {
              link.classList.add('ativo');
            }
          });
        }
      });
    },
    { rootMargin: '-40% 0px -55% 0px' } // dispara quando a seção ocupa o meio da tela
  );

  secoes.forEach((secao) => observadorSecoes.observe(secao));
}

/** Fecha o menu mobile e restaura o estado */
function fecharMenuMobile(navLista, btnMenu) {
  navLista.classList.remove('aberta');
  if (btnMenu) {
    btnMenu.classList.remove('aberto');
    btnMenu.setAttribute('aria-expanded', 'false');
  }
  document.body.style.overflow = ''; // restaura o scroll
}

/* ============================================================
   5. BARRA DE PROGRESSO DE SCROLL
   ============================================================
*/
function iniciarBarraProgresso() {
  const barra = qs('#barra-progresso');

  if (!barra) return;

  /*
    scroll dispara cada vez que o usuário rola a página.
    scrollY = pixels rolados do topo
    scrollHeight = altura total do documento
    clientHeight = altura visível da janela

    Cálculo: (rolado / total_rolável) * 100 = porcentagem
    total_rolável = scrollHeight - clientHeight (parte que pode ser rolada)
  */
  window.addEventListener('scroll', () => {
    const totalRolavel = document.documentElement.scrollHeight - window.innerHeight;
    const percentual = totalRolavel > 0 ? (window.scrollY / totalRolavel) * 100 : 0;

    barra.style.width = `${percentual}%`;
  }, { passive: true });
  /*
    { passive: true } informa ao browser que este listener nunca vai chamar
    preventDefault() — permite que o browser otimize o scroll (mais performático).
  */
}

/* ============================================================
   6. HEADER COMPACTO E BOTÃO VOLTAR AO TOPO
   ============================================================
*/
function iniciarComportamentoScroll() {
  const header = qs('#header');
  const btnTopo = qs('#btn-topo');

  let ultimoScroll = 0;   // para detectar direção do scroll

  window.addEventListener('scroll', () => {
    const scrollAtual = window.scrollY;

    // Header encolhe após 80px de scroll
    if (header) {
      if (scrollAtual > 80) {
        header.classList.add('compacto');
      } else {
        header.classList.remove('compacto');
      }
    }

    // Botão "voltar ao topo" aparece após 400px de scroll
    if (btnTopo) {
      if (scrollAtual > 400) {
        btnTopo.removeAttribute('hidden'); // remove o atributo hidden do HTML
      } else {
        btnTopo.setAttribute('hidden', ''); // adiciona de volta
      }
    }

    ultimoScroll = scrollAtual;
  }, { passive: true });

  // Clique no botão voltar ao topo
  if (btnTopo) {
    btnTopo.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }
}

/* ============================================================
   7. ANIMAÇÕES POR INTERSECTION OBSERVER
   ============================================================
   IntersectionObserver é uma API moderna do browser que detecta quando
   um elemento entra ou sai da área visível da tela (viewport).

   Alternativa antiga (ruim): usar scroll event + getBoundingClientRect()
   em cada scroll — muito lento, bloqueia a thread principal.

   Com IntersectionObserver: o browser notifica quando necessário,
   sem precisar verificar a cada pixel de scroll. Muito mais eficiente.
*/
function iniciarAnimacoesScroll() {
  /*
    threshold: 0.15 significa que o callback dispara quando 15% do elemento
    está visível na tela. Valor entre 0 (qualquer pixel) e 1 (totalmente visível).
  */
  const configuracao = {
    threshold: 0.15,
    rootMargin: '0px 0px -50px 0px',
    /*
      rootMargin: '-50px' na parte de baixo significa que o gatilho dispara
      50px ANTES do elemento chegar ao final da tela — antecipa a animação.
    */
  };

  const observador = new IntersectionObserver((entradas) => {
    entradas.forEach((entrada) => {
      if (entrada.isIntersecting) {
        /*
          isIntersecting = true: o elemento está visível na tela.
          Adicionamos a classe 'visivel' que o CSS usa para aplicar a animação.
        */
        entrada.target.classList.add('visivel');

        /*
          unobserve: para de observar este elemento após ele aparecer.
          Por que? A animação de entrada acontece uma vez só.
          Parar de observar libera recursos do browser.
        */
        observador.unobserve(entrada.target);
      }
    });
  }, configuracao);

  // Observa todos os elementos marcados para animação
  const elementosAnimados = qsAll('[data-animar]');
  elementosAnimados.forEach((el) => observador.observe(el));

  // Observer específico para cards do cardápio (stagger delay)
  const cards = qsAll('.card-prato');
  let indexCard = 0;

  const observadorCards = new IntersectionObserver((entradas) => {
    entradas.forEach((entrada) => {
      if (entrada.isIntersecting) {
        /*
          Stagger: cada card aparece com um pequeno delay adicional.
          transitionDelay aplica o atraso CSS diretamente no elemento.
          Resultado: os cards aparecem em cascata, não todos de uma vez.
        */
        entrada.target.style.transitionDelay = `${indexCard * 80}ms`;
        entrada.target.classList.add('visivel');
        indexCard++;
        observadorCards.unobserve(entrada.target);
      }
    });
  }, { threshold: 0.1 });

  cards.forEach((card) => observadorCards.observe(card));

  // Observer para a linha da timeline
  const timelineLinha = qs('.timeline-linha');
  if (timelineLinha) {
    const obsTimeline = new IntersectionObserver((entradas) => {
      entradas.forEach((e) => {
        if (e.isIntersecting) {
          timelineLinha.classList.add('visivel');
          obsTimeline.unobserve(timelineLinha);
        }
      });
    }, { threshold: 0.5 });
    obsTimeline.observe(timelineLinha);
  }
}

/* ============================================================
   8. ANIMAÇÕES DO HERO
   ============================================================
   O hero tem animações especiais que disparamos manualmente
   após o loading screen sumir.
*/
function dispararAnimacoesHero() {
  const titulo = qs('.hero-titulo');
  const subtituloAcima = qs('.hero-subtitulo-acima');

  // Pequeno delay para a transição ficar visível
  requestAnimationFrame(() => {
    /*
      requestAnimationFrame executa o código no próximo "frame" de renderização.
      Isso garante que o browser já aplicou os estilos iniciais antes de mudá-los,
      evitando que a animação "pule" direto para o estado final.
    */
    if (subtituloAcima) {
      subtituloAcima.classList.add('visivel');
      subtituloAcima.style.opacity = '1';
      subtituloAcima.style.transform = 'translateY(0)';
      subtituloAcima.style.transition = 'opacity 1s ease, transform 1s ease';
    }

    if (titulo) {
      // Pequeno atraso para o título começar depois do subtítulo
      setTimeout(() => titulo.classList.add('visivel'), 300);
    }

    // Descrição e botões — animados pelo CSS com transition-delay
    const heroBotoes = qs('.hero-botoes');
    const heroDesc = qs('.hero-descricao');
    if (heroDesc) heroDesc.classList.add('visivel');
    if (heroBotoes) heroBotoes.classList.add('visivel');
  });
}

/* ============================================================
   9. EFEITO PARALLAX DO HERO
   ============================================================
   Parallax: o fundo move mais devagar que o conteúdo ao rolar,
   criando ilusão de profundidade (como camadas em diferentes distâncias).

   Funcionamento: ao rolar, ajustamos backgroundPositionY do hero.
   Se o usuário rolou 100px, o fundo move apenas 40px (fator 0.4).
*/
function iniciarParallax() {
  const hero = qs('#hero');

  if (!hero) return;

  /*
    Verificamos se o usuário prefere movimento reduzido.
    Se sim, não instalamos o parallax (acessibilidade).
  */
  const prefereReducao = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefereReducao) return;

  /*
    Também desabilitamos em mobile — o efeito fica ruim em touch
    e consome bateria desnecessariamente.
  */
  const isMobile = window.matchMedia('(max-width: 768px)').matches;
  if (isMobile) return;

  window.addEventListener('scroll', () => {
    const scrollY = window.scrollY;

    /*
      Só aplica parallax enquanto o hero está visível.
      hero.offsetHeight = altura do hero em pixels.
    */
    if (scrollY < hero.offsetHeight) {
      /*
        fator 0.4: o fundo move 40% da velocidade do scroll.
        Valores menores = mais dramático. 0 = fundo fixo. 1 = sem parallax.
      */
      const deslocamento = scrollY * 0.4;

      /*
        Usamos transform: translateY ao invés de backgroundPositionY
        porque transform é processado pela GPU (mais suave, sem travar).
        will-change: transform pode ser adicionado via JS para mais performance.
      */
      hero.style.backgroundPositionY = `calc(50% + ${deslocamento}px)`;
    }
  }, { passive: true });
}

/* ============================================================
   10. FILTRO DO CARDÁPIO
   ============================================================
*/
function iniciarFiltroCardapio() {
  const botoesFiltragem = qsAll('.filtro-btn');
  const cards = qsAll('.card-prato');

  botoesFiltragem.forEach((btn) => {
    btn.addEventListener('click', () => {
      const filtro = btn.getAttribute('data-filtro');

      // Atualiza botão ativo (visuais e acessibilidade)
      botoesFiltragem.forEach((b) => {
        b.classList.remove('ativo');
        b.setAttribute('aria-pressed', 'false');
      });
      btn.classList.add('ativo');
      btn.setAttribute('aria-pressed', 'true');

      // Filtra os cards
      let indiceVisivel = 0; // para recalcular o stagger

      cards.forEach((card) => {
        const categoria = card.getAttribute('data-categoria');
        const deveAparecer = filtro === 'todos' || categoria === filtro;

        if (deveAparecer) {
          card.classList.remove('oculto');

          /*
            Reanima o card: resetamos a opacidade e disparamos novamente.
            Isso cria o efeito de reentrada dos cards ao filtrar.
          */
          card.classList.remove('visivel');

          // timeout para permitir que o browser "veja" o estado reset antes de animar
          const delay = indiceVisivel * 80;
          setTimeout(() => {
            card.style.transitionDelay = `${delay}ms`;
            card.classList.add('visivel');
          }, 50);

          indiceVisivel++;
        } else {
          card.classList.add('oculto');
          card.classList.remove('visivel');
        }
      });
    });
  });
}

/* ============================================================
   11. TOAST NOTIFICATIONS
   ============================================================
   Toasts são mensagens temporárias. Criamos um elemento no DOM,
   exibimos por alguns segundos, e depois removemos.

   @param {string} mensagem - texto a exibir
   @param {string} tipo - 'sucesso', 'erro', ou 'aviso'
*/
function mostrarToast(mensagem, tipo = 'aviso') {
  const container = qs('#toasts');
  if (!container) return;

  // Ícones para cada tipo de toast
  const icones = {
    sucesso: '✓',
    erro: '✕',
    aviso: '⚠',
  };

  // Cria o elemento toast
  const toast = document.createElement('div');
  toast.className = `toast ${tipo}`;

  /*
    SEGURANÇA: usamos textContent para o texto da mensagem,
    nunca innerHTML. Isso impede XSS caso a mensagem contenha
    código HTML injetado. textContent trata tudo como texto puro.
  */
  const icone = document.createElement('span');
  icone.className = 'toast-icone';
  icone.textContent = icones[tipo] || '•';

  const texto = document.createElement('span');
  texto.textContent = mensagem; // textContent — SEGURO contra XSS

  toast.appendChild(icone);
  toast.appendChild(texto);
  container.appendChild(toast);

  /*
    Remove o toast após 4 segundos:
    1. Adiciona classe 'saindo' para disparar animação de saída
    2. Após a animação (300ms), remove do DOM
  */
  setTimeout(() => {
    toast.classList.add('saindo');
    toast.addEventListener('animationend', () => toast.remove(), { once: true });
  }, 4000);
}

/* ============================================================
   12. BANNER LGPD
   ============================================================
   localStorage é um armazenamento de dados no próprio browser do usuário.
   Os dados persistem entre sessões (diferente de sessionStorage, que some ao fechar).
   Aqui usamos para lembrar se o usuário já aceitou os cookies.
*/
function iniciarBannerLGPD() {
  const banner = qs('#banner-lgpd');
  const btnAceitar = qs('#btn-aceitar-cookies');
  const btnRecusar = qs('#btn-recusar-cookies');

  if (!banner) return;

  /*
    localStorage.getItem('lgpd-consentimento') retorna:
    - null: usuário nunca interagiu
    - 'aceito': usuário aceitou
    - 'recusado': usuário recusou
  */
  const consentimento = localStorage.getItem('lgpd-consentimento');

  if (!consentimento) {
    // Primeira visita: mostra o banner após 2 segundos
    setTimeout(() => {
      banner.removeAttribute('hidden');
    }, 2000);
  }

  // Botão aceitar
  if (btnAceitar) {
    btnAceitar.addEventListener('click', () => {
      localStorage.setItem('lgpd-consentimento', 'aceito');
      fecharBanner(banner);
      mostrarToast('Preferências salvas. Obrigado!', 'sucesso');
    });
  }

  // Botão recusar
  if (btnRecusar) {
    btnRecusar.addEventListener('click', () => {
      localStorage.setItem('lgpd-consentimento', 'recusado');
      fecharBanner(banner);
      // Aqui você removeria cookies de tracking se houvesse
    });
  }
}

/** Anima o fechamento do banner LGPD */
function fecharBanner(banner) {
  banner.style.transition = 'transform 0.4s ease, opacity 0.4s ease';
  banner.style.transform = 'translateY(100%)';
  banner.style.opacity = '0';

  setTimeout(() => banner.setAttribute('hidden', ''), 400);
}

/* ============================================================
   13. FORMULÁRIO DE CONTATO + SEGURANÇA
   ============================================================
*/
function iniciarFormulario() {
  const form = qs('#form-contato');
  if (!form) return;

  // Contador de caracteres da mensagem
  const campoMensagem = qs('#mensagem');
  const contador = qs('#contador-mensagem');

  if (campoMensagem && contador) {
    /*
      'input' dispara a cada tecla digitada — diferente de 'change'
      que só dispara ao sair do campo.
    */
    campoMensagem.addEventListener('input', () => {
      const qtd = campoMensagem.value.length;
      contador.textContent = `${qtd} / 500`;

      // Alerta visual quando próximo do limite
      if (qtd > 450) {
        contador.style.color = '#e05555';
      } else {
        contador.style.color = '';  // volta para a cor do CSS
      }
    });
  }

  // Efeito ripple nos botões primários
  const btnsPrimarios = qsAll('.btn-primario');
  btnsPrimarios.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      criarRipple(e, btn);
    });
  });

  // --- Rate limiting de envios ---
  /*
    Rate limiting: limitamos a quantas vezes o formulário pode ser enviado.
    Isso não substitui rate limiting no servidor, mas ajuda contra bots simples
    e erros acidentais do usuário (clicar várias vezes rapidamente).
  */
  let ultimoEnvio = 0;
  const INTERVALO_MINIMO = 30000; // 30 segundos entre envios

  // Submit do formulário
  form.addEventListener('submit', (e) => {
    e.preventDefault(); // impede o envio padrão (que recarregaria a página)

    const agora = Date.now(); // milissegundos desde 01/01/1970 (timestamp)

    // Verificação de rate limiting
    if (agora - ultimoEnvio < INTERVALO_MINIMO) {
      const segundosRestantes = Math.ceil((INTERVALO_MINIMO - (agora - ultimoEnvio)) / 1000);
      mostrarToast(`Aguarde ${segundosRestantes}s antes de enviar novamente.`, 'aviso');
      return;
    }

    // Verifica o honeypot PRIMEIRO (antes de qualquer validação)
    const honeypot = qs('#campo-armadilha');
    if (honeypot && honeypot.value !== '') {
      /*
        Campo honeypot preenchido = bot detectado.
        NÃO avisamos o bot que foi detectado — simplesmente fingimos sucesso.
        Isso confunde os bots e não os avisa sobre a proteção.
      */
      console.warn('[Segurança] Tentativa de envio por bot bloqueada.');
      // Simula sucesso falso para o bot
      mostrarToast('Mensagem enviada! Retornaremos em breve.', 'sucesso');
      form.reset();
      return;
    }

    // Coleta e valida os dados
    const dados = {
      nome: qs('#nome')?.value.trim() ?? '',
      email: qs('#email')?.value.trim() ?? '',
      telefone: qs('#telefone')?.value.trim() ?? '',
      dataReserva: qs('#data-reserva')?.value ?? '',
      mensagem: qs('#mensagem')?.value.trim() ?? '',
    };

    const erros = validarFormulario(dados);

    if (Object.keys(erros).length > 0) {
      // Exibe erros nos campos correspondentes
      exibirErrosFormulario(erros);
      mostrarToast('Por favor, corrija os campos destacados.', 'erro');
      return;
    }

    // Limpa erros anteriores
    limparErrosFormulario();

    /*
      SIMULAÇÃO DE ENVIO:
      Este é um site estático (sem servidor), então não enviamos de verdade.
      Em produção, usaríamos fetch() para enviar para uma API:

      fetch('/api/contato', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dadosSanitizados),
      })

      Os dados sanitizados (escapados) são seguros para exibição.
      Para enviar ao servidor, mandamos os dados originais (sem escape)
      e deixamos o servidor sanitizar para o banco de dados.
    */
    const dadosSanitizados = {
      nome: sanitizarTexto(dados.nome),
      email: sanitizarTexto(dados.email),
      mensagem: sanitizarTexto(dados.mensagem),
    };

    console.log('[Formulário] Dados prontos para envio:', dadosSanitizados);
    // Em produção: enviar via fetch() para a API

    // Sucesso!
    ultimoEnvio = Date.now(); // registra horário do envio para rate limiting
    form.reset();
    contador && (contador.textContent = '0 / 500');
    mostrarToast('Mensagem enviada com sucesso! Entraremos em contato em breve.', 'sucesso');
  });
}

/**
 * Valida os dados do formulário.
 * Retorna um objeto com os erros encontrados.
 * Se o objeto estiver vazio {}, não há erros.
 *
 * @param {Object} dados - campos do formulário
 * @returns {Object} erros - { campo: 'mensagem de erro' }
 */
function validarFormulario(dados) {
  const erros = {};

  // Valida nome
  if (!dados.nome) {
    erros.nome = 'Nome é obrigatório.';
  } else if (dados.nome.length < 2) {
    erros.nome = 'Nome deve ter pelo menos 2 caracteres.';
  } else if (dados.nome.length > 60) {
    erros.nome = 'Nome deve ter no máximo 60 caracteres.';
  } else if (!/^[\p{L}\s'-]+$/u.test(dados.nome)) {
    /*
      Regex: \p{L} = qualquer letra Unicode (inclui ç, ã, é, etc.)
      \s = espaço, '-' = hífen, "'" = apóstrofo
      /u flag = modo Unicode (necessário para \p{})
      Aceita nomes como: "Maria José", "O'Brien", "Jean-Pierre"
    */
    erros.nome = 'Nome contém caracteres inválidos.';
  }

  // Valida e-mail
  if (!dados.email) {
    erros.email = 'E-mail é obrigatório.';
  } else {
    /*
      Regex de e-mail simplificado (RFC 5322 completo é muito complexo).
      Verifica: texto@texto.texto
      /i = case-insensitive (maiúsculas/minúsculas)
    */
    const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/i;
    if (!regexEmail.test(dados.email)) {
      erros.email = 'Por favor, insira um e-mail válido.';
    } else if (dados.email.length > 100) {
      erros.email = 'E-mail muito longo.';
    }
  }

  // Valida data de reserva (se preenchida)
  if (dados.dataReserva) {
    const dataEscolhida = new Date(dados.dataReserva);
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0); // reseta hora para comparar só a data

    if (dataEscolhida < hoje) {
      erros.dataReserva = 'A data não pode ser no passado.';
    }
  }

  // Valida mensagem
  if (!dados.mensagem) {
    erros.mensagem = 'Mensagem é obrigatória.';
  } else if (dados.mensagem.length < 10) {
    erros.mensagem = 'Mensagem deve ter pelo menos 10 caracteres.';
  } else if (dados.mensagem.length > 500) {
    erros.mensagem = 'Mensagem deve ter no máximo 500 caracteres.';
  }

  return erros;
}

/** Exibe erros nos campos do formulário */
function exibirErrosFormulario(erros) {
  const mapaErros = {
    nome: '#nome-erro',
    email: '#email-erro',
    dataReserva: '#data-erro',
    mensagem: '#mensagem-erro',
  };

  const mapaInputs = {
    nome: '#nome',
    email: '#email',
    dataReserva: '#data-reserva',
    mensagem: '#mensagem',
  };

  Object.keys(mapaErros).forEach((campo) => {
    const spanErro = qs(mapaErros[campo]);
    const input = qs(mapaInputs[campo]);

    if (erros[campo]) {
      if (spanErro) spanErro.textContent = erros[campo]; // textContent — seguro
      if (input) input.classList.add('invalido');
    } else {
      if (spanErro) spanErro.textContent = '';
      if (input) input.classList.remove('invalido');
    }
  });
}

/** Remove todos os erros do formulário */
function limparErrosFormulario() {
  qsAll('.campo-erro').forEach((el) => (el.textContent = ''));
  qsAll('.campo-input.invalido').forEach((el) => el.classList.remove('invalido'));
}

/* ============================================================
   EFEITO RIPPLE nos botões
   ============================================================
   O ripple é o círculo que expande a partir do ponto de clique.
   Criamos um span, posicionamos onde o clique ocorreu,
   e a animação CSS cuida do resto.
*/
function criarRipple(evento, botao) {
  const ripple = botao.querySelector('.btn-ripple');
  if (!ripple) return;

  // Posição do clique relativa ao botão
  const rect = botao.getBoundingClientRect();
  const x = evento.clientX - rect.left;
  const y = evento.clientY - rect.top;

  // Posiciona o ripple onde o usuário clicou
  ripple.style.left = `${x}px`;
  ripple.style.top = `${y}px`;

  // Reseta a animação (para poder reusar o elemento)
  ripple.classList.remove('ativo');
  // força o browser a "ver" a remoção antes de adicionar de volta
  void ripple.offsetWidth; // truque: acessar offsetWidth força reflow
  ripple.classList.add('ativo');
}

/* ============================================================
   14. INICIALIZAÇÃO — PONTO DE ENTRADA DO SCRIPT
   ============================================================
   DOMContentLoaded: dispara quando o HTML foi completamente carregado e parseado.
   É aqui que iniciamos tudo.

   Por que esperar DOMContentLoaded?
   O script está no final do <body>, então o DOM já está pronto quando chega aqui.
   Mas a boa prática é sempre envolver em DOMContentLoaded para garantir.
*/
document.addEventListener('DOMContentLoaded', () => {
  /*
    Ordem de inicialização é importante:
    1. Loading screen primeiro (aparece imediatamente)
    2. Cursor antes do scroll (precisa estar pronto quando o usuário mover o mouse)
    3. Navegação e scroll
    4. Animações (dependem dos elementos existirem)
    5. Funcionalidades específicas (cardápio, formulário, LGPD)
  */

  iniciarLoadingScreen();   // tela de carregamento
  iniciarCursor();          // cursor dourado personalizado
  iniciarNavegacao();       // links de navegação suave
  iniciarBarraProgresso();  // barra dourada de progresso no topo
  iniciarComportamentoScroll(); // header compacto + botão topo
  iniciarParallax();        // efeito parallax no hero
  iniciarAnimacoesScroll(); // Intersection Observer para animações
  iniciarFiltroCardapio();  // filtros de categoria do cardápio
  iniciarFormulario();      // formulário de contato + validação + segurança
  iniciarBannerLGPD();      // aviso de cookies/privacidade

  /*
    Log educativo no console do desenvolvedor.
    Para ver: abra DevTools (F12) > aba Console.
    Em produção, remova os console.log para não expor informações.
  */
  console.log(
    '%c🍽️ Aurum Restaurante — Site carregado com sucesso!',
    'color: #c9a84c; font-size: 14px; font-weight: bold;'
  );
  console.log(
    '%cDicas de estudo:\n' +
    '• Inspecione elementos com F12 → Elements\n' +
    '• Veja animações em slow-mo: F12 → Rendering → Animation speed\n' +
    '• Teste responsividade: F12 → Toggle device toolbar (Ctrl+Shift+M)',
    'color: #888; font-size: 11px;'
  );
});
