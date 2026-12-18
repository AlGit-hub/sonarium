/* Sonarium · idiomas de la interfaz
   Español es el idioma de base. Con «English» elegido, este archivo traduce en vivo los textos de la interfaz
   (botones, ventanas, avisos). Lo que escribe la persona (canciones, carpetas, nombres) nunca se traduce.
   Cambiar de idioma guarda la preferencia y recarga la página. */
(function(){
  "use strict";
  var KEY = "sonarium.idioma", lang = "es";
  try{ lang = localStorage.getItem(KEY) === "en" ? "en" : "es"; }catch(e){}
  document.documentElement.setAttribute("lang", lang);
  window.SonariumLang = lang;

  function wireSelector(){
    document.addEventListener("click", function(e){
      var b = e.target.closest && e.target.closest("[data-lang]"); if(!b) return;
      var v = b.getAttribute("data-lang") === "en" ? "en" : "es";
      if(v === lang) return;
      try{ localStorage.setItem(KEY, v); }catch(_){}
      location.reload();
    });
    function paint(){ document.querySelectorAll("[data-lang]").forEach(function(b){ var on = b.getAttribute("data-lang") === lang; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); }); }
    paint();
  }
  wireSelector();
  if(lang !== "en") return;

  var EN = {
    /* ---- pantalla principal ---- */
    "toca para continuar":"tap to continue","Toca para continuar":"Tap to continue","Nueva canción":"New song","Botones arriba":"Buttons on top","Hola 👋":"Hello 👋",
    "Iniciar sesión":"Sign in","Papelera":"Trash","Exportar":"Export","Imprimir":"Print","Importar":"Import","Desde PDF":"From PDF",
    "Recientes":"Recent","A – Z":"A – Z","Artistas":"Artists","+ Nueva canción":"+ New song","Carpeta":"Folder","Espacio":"Setlist",
    "Sin capo":"No capo","Anterior":"Previous","↩ Espacio":"↩ Setlist","Siguiente":"Next","velocidad":"speed",
    "Título":"Title","Artista":"Artist","¿Varios? Sepáralos con coma, «y» o «&».":"Several? Separate them with a comma, “y” or “&”.",
    "Etiquetas":"Tags","Opcional. Sepáralas con coma; luego las usas como filtro en el inicio.":"Optional. Separate with commas; you can then use them as a filter on the home screen.",
    "Tono original":"Original key","Color de la canción":"Song color","Letra con acordes":"Lyrics with chords",
    "Formato: escribe la letra normal y pon cada acorde entre corchetes justo antes de donde se toca, por ejemplo":"Format: type the lyrics as usual and put each chord in square brackets right before where it is played, for example",
    ". Deja una línea vacía para separar secciones.":". Leave an empty line to separate sections.",
    "🔆 Marcar selección como coro":"🔆 Mark selection as chorus",
    "El coro se ve en":"The chorus is shown in","negrita":"bold",
    "y con una barra de color. También puedes escribirlo a mano al estilo ChordPro: una línea":"with a colored bar. You can also write it by hand ChordPro-style: a line",
    "antes del coro y":"before the chorus and","después. Con":"after it. With","cambias la etiqueta, y":"you change the label, and","pone un título de sección.":"sets a section title.",
    "✨ Convertir acordes sobre la letra":"✨ Convert chords above lyrics","🕘 Versiones anteriores de esta canción":"🕘 Earlier versions of this song",
    "¿Copiaste una canción con los acordes en la línea de arriba (como en un cancionero)? Pégala aquí y pulsa el botón: coloca cada acorde entre corchetes en su lugar. Entiende C D E…, Do Re Mi… y la «-» como menor (A- = Am). También sirve si los acordes ya están entre corchetes: cambia [D-] por [Dm]. Revisa el resultado, a veces conviene ajustar la posición de algún acorde.":"Did you copy a song with the chords on the line above (like in a songbook)? Paste it here and press the button: it puts each chord in square brackets in place. It understands C D E…, Do Re Mi… and “-” as minor (A- = Am). It also works if the chords are already in brackets: it changes [D-] to [Dm]. Check the result; sometimes a chord position needs adjusting.",
    "Cancelar":"Cancel","Guardar canción":"Save song","Enviar a la papelera":"Move to trash",
    "¿Seguro que quieres eliminar esta canción? Se guardará en la papelera 12 días antes de borrarse para siempre.":"Are you sure you want to delete this song? It stays in the trash for 12 days before being erased for good.",
    "Las canciones se eliminan para siempre 12 días después de borrarlas.":"Songs are erased for good 12 days after you delete them.",
    "Cerrar":"Close","Accesibilidad":"Accessibility","Ajusta Sonarium para que sea cómodo para ti. Se guarda en este dispositivo.":"Adjust Sonarium so it is comfortable for you. Saved on this device.",
    "Tamaño del texto":"Text size","Normal":"Normal","Grande":"Large","Muy grande":"Extra large","Contraste":"Contrast","Alto":"High","Animaciones":"Animations",
    "Como el sistema":"Like the system","Completas":"Full","Reducidas":"Reduced",
    "«Como el sistema» sigue la opción de reducir animaciones de tu celular o computador.":"“Like the system” follows your phone or computer’s reduce-motion setting.",
    "El tamaño de la letra de las canciones se ajusta aparte, dentro de cada canción.":"The lyrics size is adjusted separately, inside each song.",
    "🌐 Biblioteca compartida":"🌐 Shared library","Explorar":"Browse","Compartir una canción":"Share a song",
    "Lo que compartas lo podrá ver y añadir":"What you share can be seen and added by","cualquier persona":"anyone",
    ". Comparte letras propias, de dominio público o con permiso de quien tenga los derechos.":". Share your own lyrics, public domain ones, or ones with permission from the rights holder.",
    "Más información":"More information","Confirmo que puedo compartir esta letra y acepto que sea pública.":"I confirm I can share these lyrics and accept that they will be public.",
    "Compartir con todos":"Share with everyone","Copias de seguridad":"Backups",
    "Sonarium guarda copias solas en este dispositivo (varias al día, y una por día las últimas dos semanas). Si algo sale mal, restaura una.":"Sonarium saves backups on this device by itself (several a day, and one a day for the last two weeks). If something goes wrong, restore one.",
    "Guardar una copia ahora":"Save a backup now","Versiones anteriores":"Earlier versions","Más opciones":"More options",
    "🌓 Cambiar tema claro / oscuro":"🌓 Switch light / dark theme","🎼 Metrónomo y afinador":"🎼 Metronome and tuner","📄 Términos y privacidad":"📄 Terms and privacy",
    "Aa Accesibilidad":"Aa Accessibility","📖 Guía completa de uso":"📖 Full user guide","🕘 Copias de seguridad":"🕘 Backups",
    "⬆ Importar repertorio":"⬆ Import repertoire","📄 Importar desde PDF":"📄 Import from PDF","⬇ Exportar repertorio":"⬇ Export repertoire",
    "Herramientas":"Tools","♩ Metrónomo":"♩ Metronome","🎙 Afinador":"🎙 Tuner","🎸 Tonos":"🎸 Pitches","Compás":"Time signature",
    "👆 Marcar tempo":"👆 Tap tempo","▶ Iniciar":"▶ Start","💾 Guardar este tempo en la canción":"💾 Save this tempo in the song",
    "Puedes cerrar esta ventana: el metrónomo sigue sonando y verás un botón flotante para detenerlo.":"You can close this window: the metronome keeps playing and a floating button lets you stop it.",
    "Pulsa «Activar» y toca una cuerda":"Press “Activate” and play a string","🎙 Activar micrófono":"🎙 Turn on microphone",
    "El audio se analiza en tu dispositivo y no se graba ni se envía a ningún lado.":"Audio is analyzed on your device and is never recorded or sent anywhere.",
    "Toca una nota para oír el tono de referencia y afinar de oído. Vuelve a tocarla para detenerla.":"Tap a note to hear the reference pitch and tune by ear. Tap it again to stop it.",
    "Compartir espacio":"Share setlist","🔗 Enlace con las canciones":"🔗 Link with the songs",
    "Quien lo abra puede agregar el espacio y sus canciones (letra y acordes) a su Sonarium.":"Whoever opens it can add the setlist and its songs (lyrics and chords) to their Sonarium.",
    "Copiar enlace":"Copy link","Enviar…":"Send…","📝 Lista de canciones (texto)":"📝 Song list (text)","El orden de la misa para pegar en WhatsApp.":"The running order, ready to paste into WhatsApp.",
    "Copiar texto":"Copy text","🖨 PDF o impresión":"🖨 PDF or print","Se abre la ventana de impresión: elige «Guardar como PDF» para enviarlo.":"The print window opens: choose “Save as PDF” to send it.",
    "Incluir letra y acordes (con tu tono y capo)":"Include lyrics and chords (with your key and capo)","Imprimir / PDF":"Print / PDF",
    "Imprimir o guardar en PDF":"Print or save as PDF","¿Qué imprimir?":"What to print?","Esta carpeta":"This folder","Todo el cuaderno":"The whole notebook",
    "Incluir letras y acordes (una canción por página)":"Include lyrics and chords (one song per page)","Mostrar los acordes sobre la letra":"Show chords above the lyrics",
    "Incluir índice al inicio":"Include an index at the start","En el cuadro de impresión elige «Guardar como PDF» para obtener un archivo.":"In the print dialog choose “Save as PDF” to get a file.",
    "Aceptar":"OK","Mover a…":"Move to…","Nuevo espacio temporal":"New temporary setlist",
    "Reúne aquí las canciones que vas a tocar en un momento dado. Al vencer, el espacio desaparece solo; las canciones siguen en tu cuaderno.":"Gather here the songs you will play at a given moment. When it expires the setlist disappears by itself; the songs stay in your notebook.",
    "Nombre":"Name","Duración":"Duration","días":"days","horas":"hours","min":"min","1 h":"1 h","12 h":"12 h","1 día":"1 day","2 días":"2 days","1 semana":"1 week",
    "O elige el día y la hora exactos":"Or pick the exact day and time","El tiempo se cuenta desde este momento. Después puedes extenderlo cuando quieras (máximo 90 días).":"Time counts from now. You can extend it later whenever you like (up to 90 days).",
    "Crear espacio":"Create setlist","Canciones del espacio":"Setlist songs","Guardar":"Save","Agregar a un espacio":"Add to a setlist","+ Nuevo espacio con esta canción":"+ New setlist with this song",
    "Listo":"Done","Tu cuenta":"Your account","Importar desde PDF":"Import from PDF",
    "El PDF se lee en tu navegador; no se sube a ningún servidor. Elige el archivo y el rango de páginas, revisa cada canción y marca las que quieras guardar. Los acordes se convierten solos a formato":"The PDF is read in your browser; it is not uploaded to any server. Choose the file and page range, review each song and tick the ones you want to keep. Chords are converted automatically to the format",
    "Archivo PDF":"PDF file","Desde pág.":"From page","Hasta pág.":"To page","Leer páginas":"Read pages","Guardar seleccionadas":"Save selected",
    "Volver los botones arriba":"Move buttons back to the top","Cuenta":"Account","Exportar repertorio":"Export repertoire","Imprimir o guardar como PDF":"Print or save as PDF",
    "Importar: respaldo .json o canciones en ChordPro / texto":"Import: .json backup or songs in ChordPro / text","Importar canciones desde un PDF":"Import songs from a PDF",
    "Mover los botones a una barra lateral":"Move the buttons to a side bar","Buscar canciones por título, artista o letra":"Search songs by title, artist or lyrics",
    "Buscar canción o artista…":"Search song or artist…","Ordenar canciones":"Sort songs","Cambiar vista":"Change view","Cambiar entre tema claro y oscuro":"Switch between light and dark theme",
    "Cambiar tema":"Change theme","Metrónomo y afinador":"Metronome and tuner","Accesibilidad: tamaño del texto, contraste y animaciones":"Accessibility: text size, contrast and animations",
    "Biblioteca compartida: canciones de otras personas":"Shared library: songs from other people","Biblioteca compartida":"Shared library",
    "Crear una carpeta aquí":"Create a folder here","Espacio temporal para las canciones de un momento dado":"Temporary setlist for the songs of a given moment",
    "Volver":"Back","Tamaño de letra":"Lyrics size","Ocultar acordes":"Hide chords","Cambiar entre cifrado americano (A B C) y Do Re Mi":"Switch between letter notation (A B C) and Do Re Mi",
    "Tono (sube o baja semitonos)":"Key (raise or lower semitones)","Capo (cejilla)":"Capo","Quitar un traste de capo":"Remove one capo fret","Subir un traste de capo":"Add one capo fret",
    "Más acciones":"More actions","Marcar como favorita":"Mark as favorite","Favorita":"Favorite","Más acciones de la canción":"More song actions",
    "Modo escenario: letra grande y sin distracciones":"Stage mode: big lyrics, no distractions","Modo escenario":"Stage mode",
    "Proyectar la letra (sin acordes) en pantalla grande":"Project the lyrics (no chords) on a big screen","Proyectar la letra":"Project lyrics",
    "Agregar a un espacio temporal":"Add to a temporary setlist","Descargar esta canción en formato ChordPro":"Download this song in ChordPro format","Descargar la canción":"Download song",
    "Mover a otra carpeta":"Move to another folder","Editar":"Edit","Eliminar":"Delete","Mostrar controles":"Show controls",
    "Canción anterior del espacio":"Previous song in the setlist","Volver al espacio":"Back to the setlist","Siguiente canción del espacio":"Next song in the setlist",
    "Inicio (Cuaderno)":"Home (Notebook)","Ir al inicio":"Go home","Reproducir / pausar auto-scroll":"Play / pause auto-scroll","Nombre de la canción":"Song name",
    "Intérprete o autor":"Performer or author","alegre, jóvenes, entrada":"upbeat, youth, entrance","Ej: C, Am, G#":"e.g. C, Am, G#",
    "[C]Escribe aquí la letra y coloca los acordes entre corchetes justo antes de la sílaba donde [G]van":"[C]Write the lyrics here\nand put the chords in square brackets\nright before the syllable where they [G]go",
    "[C]Escribe aquí la letra":"[C]Write the lyrics here","y coloca los acordes entre corchetes":"and put the chords in square brackets","justo antes de la sílaba donde [G]van":"right before the syllable where they [G]go",
    "Selecciona las líneas del coro y pulsa aquí":"Select the chorus lines and press here","Buscar en la biblioteca por título o artista":"Search the library by title or artist",
    "Busca por título o artista…":"Search by title or artist…","Tu nombre (opcional, si no, «anónimo»)":"Your name (optional, otherwise “anonymous”)",
    "Bajar tempo":"Slower","Subir tempo":"Faster","Tempo":"Tempo","Metrónomo sonando: toca para abrir":"Metronome playing: tap to open","Detener":"Stop","Ej: Misa del domingo":"e.g. Sunday service",
    "Más días":"More days","Duración en días":"Duration in days","Menos días":"Fewer days","Más horas":"More hours","Duración en horas":"Duration in hours","Menos horas":"Fewer hours",
    "Más minutos":"More minutes","Duración en minutos":"Duration in minutes","Menos minutos":"Fewer minutes","Buscar canción...":"Search song...",
    "Botones":"Buttons",

    /* ---- cuenta ---- */
    "Entrar":"Sign in","Crear cuenta":"Create account","Usuario":"Username","Clave":"Password","mínimo 6 caracteres":"at least 6 characters",
    "¿Quieres ver los acordes?":"Do you want to see the chords?","🎸 Sí, toco un instrumento":"🎸 Yes, I play an instrument",
    "🎤 No, solo canto":"🎤 No, I only sing","Solo la letra, más limpia y cómoda":"Lyrics only, cleaner and more comfortable",
    "Lo puedes cambiar cuando quieras con el botón 🎸 dentro de cada canción.":"You can change it any time with the 🎸 button inside each song.",
    "Elige tu avatar":"Choose your avatar","Será tu foto en Sonarium y el ícono de la pestaña del navegador.":"It will be your picture in Sonarium and the browser tab icon.",
    "Recordar en este dispositivo":"Remember on this device","Crear mi cuenta":"Create my account","Un momento…":"One moment…",
    "Tu avatar":"Your avatar","(también es el ícono de la pestaña)":"(also the tab icon)","Mostrar acordes en las canciones":"Show chords in songs",
    "Tu cuaderno (canciones, carpetas y espacios temporales) se guarda cifrado en la nube y se sincroniza solo cuando haces cambios.":"Your notebook (songs, folders and temporary setlists) is stored encrypted in the cloud and syncs by itself when you make changes.",
    "Cuadernos":"Notebooks","⟳ Sincronizar ahora":"⟳ Sync now","❔ Ver el recorrido otra vez":"❔ Take the tour again","❔ Ver el recorrido":"❔ Take the tour",
    "Reemplazar la nube con este dispositivo":"Replace the cloud with this device","🔑 Cambiar contraseña":"🔑 Change password","🛟 Clave de recuperación":"🛟 Recovery code","🛟 Nueva clave de recuperación":"🛟 New recovery code",
    "Cerrar sesión":"Sign out","Cerrar sesión y borrar lo de este dispositivo":"Sign out and erase this device’s data",
    "Protege tu cuenta.":"Protect your account.","Aún no tienes clave de recuperación: si olvidas tu clave no podrías volver a entrar.":"You don’t have a recovery code yet: if you forget your password you could not get back in.",
    "Crear clave de recuperación":"Create recovery code","🛟 Tu clave de recuperación":"🛟 Your recovery code",
    "Si algún día olvidas tu clave, este código es la":"If you ever forget your password, this code is the","única forma":"only way",
    "de volver a entrar a tu cuenta. Se muestra una sola vez: guárdalo en un lugar seguro (otra nota, un papel, un gestor de contraseñas).":"to get back into your account. It is shown only once: keep it somewhere safe (another note, a piece of paper, a password manager).",
    "Copiar":"Copy","Descargar como archivo":"Download as a file","Ya lo guardé en un lugar seguro":"I saved it somewhere safe","Continuar":"Continue",
    "Clave actual":"Current password","Clave nueva":"New password","Repite la clave nueva":"Repeat the new password","Guardar clave nueva":"Save new password",
    "Tus canciones no se vuelven a cifrar: solo cambia la clave de entrada. Los demás dispositivos te pedirán la clave nueva.":"Your songs are not re-encrypted: only the sign-in password changes. Your other devices will ask for the new password.",
    "Crear mi clave de recuperación":"Create my recovery code","Generar una nueva":"Generate a new one","🛟 Restablecer mi clave":"🛟 Reset my password","Clave de recuperación":"Recovery code","clave de recuperación":"recovery code",
    "Restablecer y entrar":"Reset and sign in","¿Olvidaste tu clave?":"Forgot your password?",
    "Si no guardaste el código, la cuenta no se puede recuperar: tendrías que crear una nueva.":"If you didn’t save the code, the account cannot be recovered: you would have to create a new one.",

    /* ---- avisos ---- */
    "Acordes convertidos":"Chords converted","Avatar actualizado":"Avatar updated","Canción descargada (.cho)":"Song downloaded (.cho)","Carpeta eliminada":"Folder deleted",
    "Cierra sesión y vuelve a entrar para activar los cuadernos":"Sign out and back in to enable notebooks","Conexión recuperada":"Back online","Copia guardada":"Backup saved","Copia restaurada":"Backup restored",
    "Coro marcado":"Chorus marked","Crea una canción para ver su recorrido":"Create a song to see its tour","Creando el enlace…":"Creating the link…","Código copiado":"Code copied","Dispositivo limpio":"Device cleaned",
    "El enlace no es válido o está incompleto":"The link is invalid or incomplete","El enlace no trae canciones":"The link has no songs",
    "El navegador bloqueó la ventana. Permite ventanas emergentes para este sitio.":"The browser blocked the window. Allow pop-ups for this site.",
    "Elige un momento que todavía no haya pasado":"Pick a moment that hasn’t passed yet","Esa copia está dañada":"That backup is damaged","Esas líneas ya son un coro":"Those lines are already a chorus",
    "Ese enlace ya no existe o está mal escrito":"That link no longer exists or is mistyped","Ese espacio ya no existe":"That setlist no longer exists","Espacio actualizado":"Setlist updated",
    "Este cuaderno todavía no tiene canciones":"This notebook has no songs yet","Este espacio todavía no tiene canciones":"This setlist has no songs yet","Gracias, la revisaré":"Thanks, I will review it",
    "Guardando tus cuadernos en la nube…":"Saving your notebooks to the cloud…","Listo, tu cuenta está protegida":"Done, your account is protected",
    "Los cuadernos son para quien tiene perfil · inicia sesión":"Notebooks are for people with a profile · sign in","Necesitas al menos 2 cuadernos para pasar canciones":"You need at least 2 notebooks to move songs",
    "Necesitas internet para crear el enlace":"You need internet to create the link","No hay canciones para imprimir":"There are no songs to print","No se pudo copiar":"Could not copy",
    "No se pudo crear el enlace en este navegador":"Could not create the link in this browser",
    "No se pudo guardar bien en este dispositivo (¿poco espacio?). Exporta tu repertorio para no perder cambios.":"Could not save properly on this device (low space?). Export your repertoire so you don’t lose changes.",
    "No se pudo guardar en este dispositivo (¿poco espacio?). Exporta tu repertorio para no perder cambios.":"Could not save on this device (low space?). Export your repertoire so you don’t lose changes.",
    "No se pudo usar el micrófono (revisa el permiso del navegador)":"Could not use the microphone (check the browser permission)","Orden actualizado":"Order updated",
    "Pon al menos 1 minuto de duración":"Set a duration of at least 1 minute","Reglas copiadas":"Rules copied","Selecciona el texto y cópialo":"Select the text and copy it","Selecciónalo y cópialo a mano":"Select it and copy it by hand",
    "Sesión cerrada":"Signed out","Sesión iniciada":"Signed in","Cuenta creada":"Account created","Clave cambiada":"Password changed","Clave restablecida":"Password reset",
    "Sin conexión: tus canciones siguen aquí":"Offline: your songs are still here","Sincronizando…":"Syncing…","Sonarium instalado":"Sonarium installed","Tu navegador no permite audio":"Your browser does not allow audio",
    "Toca la letra para ver u ocultar los controles":"Tap the lyrics to show or hide the controls","Ya estaba en ese espacio":"It was already in that setlist",
    "Tus canciones solo están en este dispositivo · guarda una copia con Exportar o inicia sesión":"Your songs are only on this device · save a copy with Export or sign in",
    "Tus herramientas ahora están en la barra de la izquierda · pasa el cursor para ver los nombres":"Your tools are now in the left bar · hover to see the names",
    "Ventana abierta: arrástrala al proyector y pulsa F para pantalla completa":"Window open: drag it to the projector and press F for full screen",
    "Versión cargada en el editor. Pulsa Guardar para quedarte con ella.":"Version loaded in the editor. Press Save to keep it.",
    "Sin conexión":"Offline","Sincronizado":"Synced","Guardando…":"Saving…",

    /* ---- cuadernos ---- */
    "Nuevo cuaderno":"New notebook","Editar cuaderno":"Edit notebook","Crear":"Create","Ícono":"Icon","Color":"Color","Eliminar cuaderno…":"Delete notebook…","🔗 Compartir":"🔗 Share",
    "Eliminar cuaderno":"Delete notebook","Papelera de cuadernos":"Notebook trash","Tu contraseña":"Your password","Mi cuaderno":"My notebook",
    "Te compartieron un cuaderno":"A notebook was shared with you","Te compartieron un espacio":"A setlist was shared with you","Agregar":"Add","Agregar a mi cuaderno":"Add to my notebook",
    "Enviar o copiar":"Send or copy","Entendido":"Got it","El cuaderno es muy grande":"The notebook is too big",
    "Hay cuadernos sin subir":"Some notebooks are not uploaded","Cerrar igual":"Sign out anyway","Reemplazar la nube":"Replace the cloud","Reemplazar":"Replace","Cerrar y borrar":"Sign out and erase"
  };

  Object.assign(EN, {
    "Abierto":"Open","Ahora no":"Not now","Apariencia":"Appearance","Atrás":"Back","Añadir":"Add","Aún no hay versiones anteriores. Se guardan cada vez que cambias y guardas esta canción.":"There are no earlier versions yet. They are saved each time you change and save this song.",
    "Bienvenido a":"Welcome to","Cada cuaderno guarda sus propias canciones, carpetas y espacios.":"Each notebook keeps its own songs, folders and setlists.","Cargar más":"Load more","Cargar":"Load",
    "Coro":"Chorus","Eliminar espacio":"Delete setlist","Eliminar ya":"Delete now","Empecemos 🎶":"Let’s start 🎶","Escribe el nombre del cuaderno":"Type the notebook’s name","Escribe «Eliminar cuaderno»":"Type “Delete notebook”",
    "Espacios temporales":"Temporary setlists","Esta carpeta está vacía. Crea una canción aquí o arrastra canciones desde otra carpeta.":"This folder is empty. Create a song here or drag songs in from another folder.",
    "Guía de uso":"User guide","La papelera está vacía.":"The trash is empty.","Marcar todas":"Select all","Mover →":"Move →","Mover":"Move","Ninguna canción coincide con la búsqueda.":"No song matches your search.",
    "No encontré una digitación cómoda para este acorde.":"I could not find a comfortable fingering for this chord.","No hay canciones que coincidan.":"No matching songs.","No hay cuadernos en la papelera.":"There are no notebooks in the trash.",
    "No tengo un diagrama para este acorde.":"I don’t have a diagram for this chord.","Novedad: Cuadernos":"New: Notebooks","Nuevo":"New","Pasar a otro cuaderno":"Move to another notebook","Publicar":"Publish","Restaurar":"Restore","Saltar":"Skip",
    "Se quitan del cuaderno de origen y pasan al de destino.":"They are removed from the source notebook and moved to the destination.","Todavía no hay copias. Se crean solas mientras usas Sonarium.":"There are no backups yet. They are created by themselves while you use Sonarium.",
    "Todavía no tienes espacios temporales.":"You don’t have any temporary setlists yet.","Tus cuadernos":"Your notebooks","Ver mis cuadernos":"See my notebooks","Ya puedes tener":"You can now have","varios cuadernos":"several notebooks","ya está":"already there",
    "Ya tienes una canción con este título; si la guardas quedará repetida.":"You already have a song with this title; if you save it, it will be duplicated.","Los encuentras en tu perfil, justo arriba de «Sincronizar ahora».":"You’ll find them in your profile, right above “Sync now”.",
    "⇄ Pasar canciones entre cuadernos":"⇄ Move songs between notebooks","⇄ Pasar canciones":"⇄ Move songs","⇄ Pasar varias canciones a la vez…":"⇄ Move several songs at once…","⇪ Compartir":"⇪ Share",
    "▶ Recorrido de la canción":"▶ Song tour","▶ Recorrido del Cuaderno":"▶ Notebook tour","★ Favoritas":"★ Favorites","⚑ Reportar esta canción":"⚑ Report this song","✎ Editar":"✎ Edit","✕ Quitar filtro":"✕ Clear filter",
    "⬆ Importar un repertorio":"⬆ Import a repertoire","🌐 Explorar la biblioteca":"🌐 Browse the library","💻 Computador":"💻 Computer","📱 Celular y tablet":"📱 Phone and tablet","📲 Instalar Sonarium en este dispositivo":"📲 Install Sonarium on this device",
    "📲 Para instalar: toca Compartir y luego «Agregar a pantalla de inicio».":"📲 To install: tap Share, then “Add to Home Screen”.",
    "Reportar esta canción":"Report this song","Motivo":"Reason","Enviar reporte":"Send report","Tus apps":"Your apps","Términos y privacidad":"Terms and privacy",
    "♪ Tono":"♪ Key","Filtrar por tono":"Filter by key","Todos":"All",
    "Cuaderno":"Notebook","Gestión del cuaderno":"Notebook management","Importar canciones":"Import songs",
    "Elige cómo quieres traer canciones a tu cuaderno:":"Choose how you want to bring songs into your notebook:",
    "📁 Desde archivo (.json, ChordPro o texto)":"📁 From file (.json, ChordPro or text)",
    "Restaura un respaldo de Sonarium o importa archivos .cho, .crd, .pro y .txt.":"Restore a Sonarium backup or import .cho, .crd, .pro and .txt files.",
    "📄 Desde PDF":"📄 From PDF",
    "Lee un cancionero en PDF en tu navegador y convierte los acordes a [C].":"Read a PDF songbook in your browser and convert chords to [C].",
    "⬆ Importar canciones (archivo o PDF)":"⬆ Import songs (file or PDF)",
    "🖨 Imprimir o guardar en PDF":"🖨 Print or save as PDF",
    "Cifrado (ABC / Do Re Mi)":"Notation (ABC / Do Re Mi)",
    "Solo lectura activo · edición bloqueada":"Read-only active · editing locked",
    "Edición desbloqueada":"Editing unlocked",
    "Edición desbloqueada · tono guardado restaurado":"Editing unlocked · saved key restored",
    "Modo solo lectura activo · toca 🔒 para desbloquear":"Read-only mode active · tap 🔒 to unlock",
    "Solo lectura: bloquear edición accidental":"Read-only: lock accidental editing",
    "Solo lectura: bloquear edición":"Read-only: lock editing",
    "Solo lectura activo (toca para desbloquear edición)":"Read-only active (tap to unlock editing)",
    "Importar canciones desde archivo (.json, ChordPro, texto) o PDF":"Import songs from file (.json, ChordPro, text) or PDF",
    "Gestión del cuaderno: exportar, imprimir y papelera":"Notebook management: export, print and trash",
    "Velocidad de auto-scroll":"Auto-scroll speed",
    "Disminuir tamaño de letra":"Decrease lyrics size",
    "Aumentar tamaño de letra":"Increase lyrics size",
    "Bajar medio tono":"Transpose down a semitone",
    "Subir medio tono":"Transpose up a semitone",
    "Descargar (.cho)":"Download (.cho)",
    "Metrónomo":"Metronome",
    "Buscar canción":"Search song",
    "Por título":"By title",
    "Por artista":"By artist",
    "En la letra":"In lyrics",
    "✔ Afinada":"✔ In tune",
    "Ver en cuadrícula":"Grid view",
    "Ver en lista":"List view",
    "Cambiar a tema oscuro":"Switch to dark theme",
    "Cambiar a tema claro":"Switch to light theme",
    "Generando enlace…":"Generating link…",
    "Descartar cambios":"Discard changes",
    "Tienes cambios sin guardar. ¿Seguro que quieres cerrar?":"You have unsaved changes. Are you sure you want to close?",
    "Descartar":"Discard",
    "Seguir editando":"Keep editing",
    "Eliminar para siempre":"Delete forever",
    "¿Eliminar esta canción para siempre? No se puede deshacer.":"Delete this song forever? This cannot be undone.",
    "El rango de páginas no es válido (la página inicial es mayor que la final).":"Invalid page range (start page is greater than end page)."
  });

  /* avisos con datos variables */
  var PATS = [
    [/^Carpeta «(.+)» creada$/, function(m){ return "Folder “" + m[1] + "” created"; }],
    [/^Carpeta movida a (.+)$/, function(m){ return "Folder moved to " + m[1]; }],
    [/^«(.+)» se (copió en|movió a) «(.+)»$/, function(m){ return "“" + m[1] + "” " + (m[2] === "copió en" ? "copied to" : "moved to") + " “" + m[3] + "”"; }],
    [/^«(.+)» ahora está en (.+)$/, function(m){ return "“" + m[1] + "” is now in " + m[2]; }],
    [/^Espacio «(.+)» creado$/, function(m){ return "Setlist “" + m[1] + "” created"; }],
    [/^Espacio extendido: vence en (.+)$/, function(m){ return "Setlist extended: expires in " + m[1]; }],
    [/^Se importaron (\d+) (canción|canciones)( desde PDF)?(?: en «(.+)»)?(?: · (\d+) no se pudieron leer)?$/, function(m){ return m[1] + (m[2] === "canción" ? " song" : " songs") + " imported" + (m[3] ? " from PDF" : "") + (m[4] ? " into “" + m[4] + "”" : "") + (m[5] ? " · " + m[5] + " could not be read" : ""); }],
    [/^Agregada a «(.+)»$/, function(m){ return "Added to “" + m[1] + "”"; }],
    [/^Tempo guardado: (\d+) BPM$/, function(m){ return "Tempo saved: " + m[1] + " BPM"; }],
    [/^Espacio «(.+)» agregado · dura 2 días \(puedes editarlo\)$/, function(m){ return "Setlist “" + m[1] + "” added · lasts 2 days (you can edit it)"; }],
    [/^Cuaderno «(.+)» agregado · (\d+) canciones(?: \((\d+) ya las tenías\))?$/, function(m){ return "Notebook “" + m[1] + "” added · " + m[2] + " songs" + (m[3] ? " (" + m[3] + " you already had)" : ""); }],
    [/^Cuaderno «(.+)» restaurado$/, function(m){ return "Notebook “" + m[1] + "” restored"; }],
    [/^Cuaderno «(.+)»$/, function(m){ return "Notebook “" + m[1] + "”"; }],
    [/^«(.+)» está en la papelera · (\d+) días para restaurarlo$/, function(m){ return "“" + m[1] + "” is in the trash · " + m[2] + " days to restore it"; }],
    [/^Ya tienes (\d+) cuadernos · elimina uno para restaurar este$/, function(m){ return "You already have " + m[1] + " notebooks · delete one to restore this one"; }],
    [/^«(.+)» se eliminó desde otro dispositivo · está en la papelera de cuadernos$/, function(m){ return "“" + m[1] + "” was deleted from another device · it is in the notebook trash"; }],
    [/^«(.+)» todavía no tiene canciones\.$/, function(m){ return "“" + m[1] + "” has no songs yet."; }],
    [/^Vence en (.+)$/, function(m){ return "Expires in " + m[1]; }],
    [/^vence en (.+)$/, function(m){ return "expires in " + m[1]; }],
    [/^🏠 (.+) \(inicio\)$/, function(m){ return "🏠 " + m[1] + " (home)"; }],
    [/^Capo en el traste (\d+)$/, function(m){ return "Capo on fret " + m[1]; }],
    [/^Capo quitado$/, function(){ return "Capo removed"; }],
    [/^Capo (\d+)( · .+)?$/, function(m){ return "Capo " + m[1] + (m[2] || ""); }],
    [/^💡 (Con capo (\d+)|Sin capo) tocas más fácil \((.+)\)\. Toca para aplicar\.$/, function(m){ return "💡 " + (m[2] ? "With capo " + m[2] : "Without a capo") + " it is easier to play (" + m[3] + "). Tap to apply."; }],
    [/^Enlace de «(.+)»$/, function(m){ return "Link for “" + m[1] + "”"; }],
    [/^Compartir «(.+)»$/, function(m){ return "Share “" + m[1] + "”"; }],
    [/^La carpeta «(.+)»$/, function(m){ return "The folder “" + m[1] + "”"; }],
    [/^(\d+) (canción|canciones)$/, function(m){ return m[1] + (m[2] === "canción" ? " song" : " songs"); }],
    [/^Sincronizado · (.+)$/, function(m){ return "Synced · " + m[1]; }],
    [/^ahora mismo$/, function(){ return "just now"; }],
    [/^«(.+)» trae (\d+) (canción|canciones)(?: en (\d+) (carpeta|carpetas))?\. Se agregará a este cuaderno dentro de una carpeta nueva\.$/, function(m){ return "“" + m[1] + "” has " + m[2] + (m[3] === "canción" ? " song" : " songs") + (m[4] ? " in " + m[4] + (m[5] === "carpeta" ? " folder" : " folders") : "") + ". It will be added to this notebook inside a new folder."; }],
    [/^«(.+)» trae (\d+) (canción|canciones):$/, function(m){ return "“" + m[1] + "” has " + m[2] + (m[3] === "canción" ? " song" : " songs") + ":"; }],
    [/^Quien lo abra recibirá una copia de las (\d+) canciones .+$/, function(m){ return "Whoever opens it gets a copy of the " + m[1] + " songs (with their folders) and cannot change your notebook. If you edit yours later, the link does not update: it is a snapshot of today."; }]
  ];

  var norm = function(s){ return s.replace(/\s+/g, " ").trim(); };
  function tr(str){
    var n = norm(str); if(!n) return null;
    var v = EN[n]; if(v !== undefined) return v;
    for(var i = 0; i < PATS.length; i++){ var m = PATS[i][0].exec(n); if(m) return PATS[i][1](m); }
    return null;
  }
  var SKIP = ["SCRIPT", "STYLE", "TEXTAREA", "INPUT", "CODE", "PRE", "NOSCRIPT"];
  function skipNode(n){
    for(var e = n.nodeType === 1 ? n : n.parentElement; e; e = e.parentElement){
      if(SKIP.indexOf(e.tagName) >= 0) return true;
      if(e.id === "songRender" || e.id === "printRoot" || e.hasAttribute("data-nt")) return true;
    }
    return false;
  }
  function doText(n){
    var cur = n.nodeValue; if(!cur || !/\S/.test(cur)) return;
    if(skipNode(n)) return;
    var t = tr(cur); if(t === null) return;
    var out = cur.match(/^\s*/)[0] + t + cur.match(/\s*$/)[0];
    if(out !== cur) n.nodeValue = out;
  }
  var ATTRS = ["title", "placeholder", "aria-label", "data-label"];
  function doEl(e){
    if(e.nodeType !== 1 || e.tagName === "SCRIPT" || e.tagName === "STYLE") return;
    for(var a = e; a; a = a.parentElement){ if(a.id === "songRender" || a.id === "printRoot" || a.hasAttribute("data-nt")) return; }
    for(var i = 0; i < ATTRS.length; i++){
      var v = e.getAttribute(ATTRS[i]); if(!v) continue;
      var t = tr(v); if(t !== null && t !== v) e.setAttribute(ATTRS[i], t);
    }
  }
  function walk(root){
    if(root.nodeType === 3){ doText(root); return; }
    if(root.nodeType !== 1) return;
    doEl(root);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null), n;
    while((n = w.nextNode())){ if(n.nodeType === 3) doText(n); else doEl(n); }
  }
  var queue = new Set(), scheduled = false;
  function flush(){
    scheduled = false;
    var list = Array.from(queue); queue.clear();
    list.forEach(function(n){ if(n.isConnected !== false) walk(n); });
  }
  function enqueue(n){ queue.add(n); if(!scheduled){ scheduled = true; (window.requestAnimationFrame || setTimeout)(flush); } }
  function start(){
    walk(document.body);
    document.title = document.title;   // el título de la página se deja en español
    new MutationObserver(function(list){
      list.forEach(function(r){
        if(r.type === "childList") r.addedNodes.forEach(function(n){ enqueue(n); });
        else if(r.type === "characterData") enqueue(r.target);
        else if(r.type === "attributes") enqueue(r.target);
      });
    }).observe(document.body, { childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:ATTRS });
  }
  if(document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
