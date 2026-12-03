import { StyleSheet, Text, View } from '@react-pdf/renderer'

const styles = StyleSheet.create({
  container: {
    marginTop: 14,
    marginBottom: 14,
    fontSize: 11,
  },
  strong: {
    fontWeight: 600,
  },
  paragraph: {
    marginTop: 6,
    textAlign: 'justify',
    lineHeight: 1.2,
  },
})

export function ReportPossibleStayDescription() {
  return (
    <View style={styles.container}>
      <Text style={styles.strong}>Veículo Possivelmente Parado:</Text>
      <Text style={styles.paragraph}>
        Essa função tem por objetivo sinalizar quando um veículo possivelmente
        está parado, identificando detecções consecutivas da mesma placa em um
        mesmo equipamento de leitura LPR, em um intervalo inferior a 10 minutos.
      </Text>
      <Text style={styles.paragraph}>
        No relatório, a informação aparece na coluna como{' '}
        <Text style={styles.strong}>
          “Possivelmente parado até: (data/hora) – (quantidade) detecções”
        </Text>
        , indicando o horário da última leitura da sequência e o total de
        registros realizados no intervalo.
      </Text>
      <Text style={styles.paragraph}>
        <Text style={styles.strong}>Importante:</Text> a indicação não confirma
        que o veículo esteve parado ou estacionado no local. Ela representa um
        indício baseado na recorrência de leituras da mesma placa em um mesmo
        equipamento, com intervalos inferiores a 10 minutos entre as detecções.
      </Text>
    </View>
  )
}
