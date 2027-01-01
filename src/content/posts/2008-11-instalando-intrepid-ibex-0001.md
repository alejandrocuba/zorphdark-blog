---
title: Instalando Intrepid Ibex [1]
slug: instalando-intrepid-ibex-0001
originalPath: /2008/11/instalando-intrepid-ibex-0001.html
year: 2008
month: '11'
date: '2008-11-16T19:06:00.006Z'
updated: '2008-11-25T21:39:34.390Z'
description: Desde muy pocos puntos de la Ciudad de La Habana se puede tener pleno acceso a Internet. Una minoría, entre estos, dispone de la suficiente velocidad de…
tags:
- Cuba
- software libre
- ubuntu
tagSlugs:
- cuba
- software-libre
- ubuntu
wordCount: 492
draft: false
noindex: false
canonicalUrl: https://www.zorphdark.com/2008/11/instalando-intrepid-ibex-0001.html
---

<p>Desde muy pocos puntos de la Ciudad de La Habana se puede tener pleno acceso a Internet. Una minoría, entre estos, dispone de la suficiente velocidad de conexión para llegar a descargar el contenido de un CD en un tiempo considerable. Por ello, al ciudadano común se le hace bien difícil instalar/actualizar cualquier distribución GNU/Linux.</p>
<span><p>El miércoles pasado me atreví a instalar la nueva versión de Linux <a href="https://www.ubuntu.com">Ubuntu</a>: <em>Intrepid Ibex</em> (8.10), que se liberó hace poco más de 15 días. Pude conseguir la imagen <a href="https://releases.ubuntu.com/8.10/ubuntu-8.10-desktop-i386.iso">ISO</a> gracias a mi amigo <em>lordmckill</em>, que la descargó el día siguiente de su lanzamiento. Y digo: "me atreví", porque es habitual esperar a que pase alrededor de un mes para que se estabilice un poco la nueva distribución. No obstante, hace mucho que las esperadas mejoras del GNOME 2.24, del NetworkManager 0.7 y el <em>upgrade</em> al kernel 2.6.27 despertaron toda mi curiosidad.</p>
<p>Cuando terminó de cargar el LiveCD del Intrepid Ibex, lo primero que descubrí fue que el sistema reconoció mi tarjeta gráfica ATI Mobility Radeon 9700 a través de un controlador no propietario, para sorpresa mía. Esto no sucedía en versiones anteriores, ocasionando serios problemas de compatibilidad con <a href="https://www.compiz-fusion.org">Compiz Fusion</a>, que llegaron a consumirme varias horas para hacer levantar el dichoso <em>composite</em>.</p>
<p>Tras examinar las pestañas del nuevo Nautilus y la herramienta para alojar Ubuntu en discos <abbr title="Universal Serial Bus">USB</abbr>, inicié el proceso de instalación en mi portátil. Como siempre, creo una partición <em>swap</em> de 1 Gb (igual a la cantidad de RAM que dispongo) para hibernar sin contratiempos. Al directorio raíz esta vez le asigné sólo 5.7 Gb, pues me propuse no instalar nada que utilizara bibliotecas KDE, para optimizar recursos y mantener lo más rápido posible el tiempo de carga del sistema. Es decir, mantendré una experiencia GNOME (en lo que respecta a la <abbr title="Graphical User Interface">GUI</abbr>) al menos durante los próximos 6 meses. El resto del espacio del disco se lo asigné a <em>/home</em>.</p>
<p>Me causó muy buena impresión los cambios al <em>applet</em> NetworkManager, con su sistema de "perfiles" de red, a pesar de que se me desconfiguran los parámetros de las conexiones cuando reinicio Ubuntu. Confío en que sea un problema ya resuelto para cuando acceda a los repositorios y actualice todo el sistema -quizás a mediados de la próxima semana. Después de dicho momento me decidiré a comenzar a escribir la segunda parte de esta nota.</p>
<p>Por último, me gustaría destacar que esperaba ver incluido con el Intrepid el OpenOffice.org 3.0, aunque los chicos de <a href="https://www.canonical.com">Canonical</a> habrán tenido sus razones para no haberlo hecho. De igual modo, un tema visual más innovador y refrescante habría tenido muy buenos efectos en los usuarios, así como la incorporación de los códecs <em>gstreamer-ugly</em> (para reproducir formatos propietarios, como <abbr title="Moving Picture Experts Group">MPEG</abbr> y su <em>Layer 3</em>). Respecto a la ansiada reducción del tiempo de inicio del sistema, esperemos a ver qué sorpresa nos traen para el próximo abril con el <em>Jaunty Jackalope</em>.</p></span>
