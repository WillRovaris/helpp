package expo.modules.leitornotificacoes

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Ponte entre o app (JavaScript) e o leitor de notificações do Android. */
class LeitorNotificacoesModule : Module() {
  private val contexto: Context
    get() = appContext.reactContext ?: throw IllegalStateException("Helpp: contexto do Android indisponível")

  override fun definition() = ModuleDefinition {
    Name("LeitorNotificacoes")

    /** A pessoa já ligou "Acesso às notificações" para o Helpp? */
    Function("temPermissao") {
      val ligados = Settings.Secure.getString(contexto.contentResolver, "enabled_notification_listeners") ?: ""
      ligados.contains(contexto.packageName)
    }

    /** Abre a tela do Android "Acesso às notificações". */
    Function("abrirConfiguracao") {
      contexto.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    /** Abre "Informações do app" (no Android 13+ é ali que se libera "Permitir configurações restritas"). */
    Function("abrirInfoDoApp") {
      contexto.startActivity(
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + contexto.packageName)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      )
    }

    /** Movimentações guardadas (texto JSON). */
    Function("lerPendentes") {
      Fila.ler(contexto)
    }

    Function("removerPendentes") { ids: List<String> ->
      Fila.remover(contexto, ids)
    }
  }
}
