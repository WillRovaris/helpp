package expo.modules.leitornotificacoes

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/**
 * O Android chama este serviço a cada notificação nova (depois que a pessoa liga "Acesso às notificações"
 * para o Helpp). Só olha apps de banco e só textos com "R$"; o resto é ignorado e não é guardado.
 * Funciona com o Helpp fechado. A leitura do valor/lugar é feita depois, no app (lib/notificacoesBanco.ts).
 */
class LeitorNotificacoesService : NotificationListenerService() {

  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    try {
      if (sbn == null) return
      val pacote = sbn.packageName ?: return
      if (pacote == packageName) return // as do próprio Helpp
      if (!Fila.ehBanco(pacote)) return
      val extras = sbn.notification?.extras ?: return
      val titulo = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString() ?: ""
      val texto = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: extras.getCharSequence(Notification.EXTRA_TEXT))?.toString() ?: ""
      if (!"$titulo $texto".contains("R$")) return
      if (Fila.adicionar(this, pacote, titulo, texto, sbn.postTime)) avisar(texto.ifBlank { titulo })
    } catch (e: Exception) {
      // Nunca deixa uma notificação estranha derrubar o serviço.
    }
  }

  /** Notificação do Helpp: "Movimentação detectada — toque para conferir". Abre a tela Detectados. */
  private fun avisar(resumo: String) {
    val gerente = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val canal = "helpp_detectados"
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      gerente.createNotificationChannel(NotificationChannel(canal, "Movimentações detectadas", NotificationManager.IMPORTANCE_DEFAULT))
    }
    val abrir = Intent(Intent.ACTION_VIEW, Uri.parse("helpp://detectados")).setPackage(packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    val pendente = PendingIntent.getActivity(this, 7001, abrir, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    @Suppress("DEPRECATION")
    val construtor = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(this, canal) else Notification.Builder(this)
    val aviso = construtor
      .setSmallIcon(applicationInfo.icon)
      .setContentTitle("💳 Movimentação detectada")
      .setContentText("$resumo — toque para conferir e lançar")
      .setStyle(Notification.BigTextStyle().bigText("$resumo\nToque para conferir e lançar no Helpp."))
      .setContentIntent(pendente)
      .setAutoCancel(true)
      .build()
    try {
      gerente.notify(7001, aviso)
    } catch (e: SecurityException) {
      // Sem permissão de notificação (Android 13+): a movimentação fica na lista do app mesmo assim.
    }
  }
}
