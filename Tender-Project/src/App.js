import React, { Component } from 'react';
import Home from './components/Home';
import ProcurementForm from './components/ProcurementForm';
import ProcurementList from './components/ProcurementList';
import { getWeb3 } from './services/blockchain';

class App extends Component {
  state = {
    web3: null,
    accounts: null,
    contract: null,
  };

  componentDidMount = async () => {
    try {
      const web3 = await getWeb3();
      const accounts = await web3.eth.getAccounts();
      // Here you should instantiate the contract with web3 and set it in the state

      this.setState({ web3, accounts });
    } catch (error) {
      alert(
        `Failed to load web3, accounts, or contract. Check console for details.`,
      );
      console.error(error);
    }
  };

  render() {
    if (!this.state.web3) {
      return <div>Loading Web3, accounts, and contract...</div>;
    }
    return (
      <div className="App">
        <Home />
        <ProcurementForm web3={this.state.web3} accounts={this.state.accounts} />
        <ProcurementList web3={this.state.web3} accounts={this.state.accounts} />
      </div>
    );
  }
}

export default App;
